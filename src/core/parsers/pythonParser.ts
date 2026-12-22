import type { ApiEndpoint, RawExport, RawImport, SymbolItem } from '../../types/atlas';
import type { ParseOutput } from './tsParser';
import { createId } from '../../lib/utils';

/**
 * Indentation-aware structural parser for Python source files.
 * Extracts imports, functions, async functions, classes, methods,
 * decorators, __all__ exports, and FastAPI/Flask route declarations.
 * Runs locally in the browser with no backend or Python runtime required.
 */
export function parsePython(filePath: string, content: string): ParseOutput {
  const lines = content.split(/\r?\n/);
  const symbols: SymbolItem[] = [];
  const imports: RawImport[] = [];
  const exports: RawExport[] = [];
  const apiEndpoints: ApiEndpoint[] = [];
  const parseErrors: string[] = [];

  let currentClass: { name: string; indent: number } | null = null;
  let pendingDecorators: { text: string; line: number }[] = [];
  let inTripleQuote: string | null = null;
  let allExports: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const lineNum = i + 1;

    // Track multiline triple-quoted docstrings/strings cleanly
    if (inTripleQuote) {
      if (raw.includes(inTripleQuote)) {
        inTripleQuote = null;
      }
      continue;
    }
    const stripped = raw.trim();
    if (!stripped || stripped.startsWith('#')) {
      continue;
    }

    if (
      (stripped.startsWith('"""') && !stripped.slice(3).includes('"""')) ||
      (stripped.startsWith("'''") && !stripped.slice(3).includes("'''"))
    ) {
      inTripleQuote = stripped.slice(0, 3);
      continue;
    }

    const indent = raw.length - raw.trimStart().length;

    // Exit class scope when indentation decreases
    if (currentClass && indent <= currentClass.indent && !stripped.startsWith('@')) {
      currentClass = null;
    }

    // Track decorators
    if (stripped.startsWith('@')) {
      pendingDecorators.push({ text: stripped.slice(1), line: lineNum });
      continue;
    }

    // __all__ = ["foo", "bar"]
    const allMatch = /^__all__\s*=\s*\[([^\]]*)\]/.exec(stripped);
    if (allMatch) {
      const names = allMatch[1]
        .split(',')
        .map((s) => s.trim().replace(/^['"]|['"]$/g, ''))
        .filter(Boolean);
      allExports = names;
      pendingDecorators = [];
      continue;
    }

    // from module import a, b as c
    const fromImportMatch = /^from\s+(\.*[\w.]*)\s+import\s+(.+)$/.exec(stripped);
    if (fromImportMatch) {
      const spec = fromImportMatch[1];
      let symPart = fromImportMatch[2].split('#')[0].trim();
      if (symPart.startsWith('(') && !symPart.includes(')')) {
        // Gather multi-line parenthesized imports
        let j = i + 1;
        while (j < lines.length && !symPart.includes(')')) {
          symPart += ' ' + lines[j].split('#')[0].trim();
          j++;
        }
        i = j - 1;
      }
      const cleaned = symPart.replace(/[()]/g, '');
      const syms = cleaned
        .split(',')
        .map((s) => s.trim().split(/\s+as\s+/)[0].trim())
        .filter(Boolean);

      imports.push({
        specifier: spec,
        symbols: syms,
        kind: 'python',
        line: lineNum,
      });
      pendingDecorators = [];
      continue;
    }

    // import os, sys as s
    const importMatch = /^import\s+(.+)$/.exec(stripped);
    if (importMatch) {
      const parts = importMatch[1]
        .split('#')[0]
        .split(',')
        .map((s) => s.trim().split(/\s+as\s+/)[0].trim())
        .filter(Boolean);
      for (const spec of parts) {
        imports.push({
          specifier: spec,
          symbols: [],
          kind: 'python',
          line: lineNum,
        });
      }
      pendingDecorators = [];
      continue;
    }

    // class Foo(Base):
    const classMatch = /^class\s+([A-Za-z_]\w*)(?:\(([^)]*)\))?\s*:/.exec(stripped);
    if (classMatch) {
      const name = classMatch[1];
      const isPublic = !name.startsWith('_');
      symbols.push({
        id: createId('sym'),
        name,
        kind: 'class',
        filePath,
        line: lineNum,
        exported: indent === 0 && isPublic,
        signature: classMatch[2] ? `class ${name}(${classMatch[2].trim()})` : `class ${name}`,
        confidence: 'detected',
      });
      if (indent === 0 && isPublic) {
        exports.push({ name, kind: 'named', line: lineNum });
      }
      currentClass = { name, indent };
      pendingDecorators = [];
      continue;
    }

    // async def / def foo(params):
    const defMatch = /^(?:async\s+)?def\s+([A-Za-z_]\w*)\s*\(([^)]*)\)?/.exec(stripped);
    if (defMatch) {
      const name = defMatch[1];
      const params = (defMatch[2] ?? '').trim();
      const isMethod = currentClass !== null && indent > currentClass.indent;
      const isPublic = !name.startsWith('_');

      symbols.push({
        id: createId('sym'),
        name: isMethod ? `${currentClass!.name}.${name}` : name,
        kind: isMethod ? 'method' : 'function',
        filePath,
        line: lineNum,
        exported: !isMethod && indent === 0 && isPublic,
        signature: `${name}(${params.slice(0, 60)})`,
        confidence: 'detected',
      });

      if (!isMethod && indent === 0 && isPublic) {
        exports.push({ name, kind: 'named', line: lineNum });
      }

      // Inspect decorators for FastAPI / Flask routes
      for (const dec of pendingDecorators) {
        const fastApiMatch = /^([\w.]+)\.(get|post|put|patch|delete|options|head)\(\s*['"]([^'"]+)['"]/.exec(
          dec.text,
        );
        if (fastApiMatch) {
          apiEndpoints.push({
            id: createId('api'),
            method: fastApiMatch[2].toUpperCase() as ApiEndpoint['method'],
            path: fastApiMatch[3],
            filePath,
            line: dec.line,
            handler: name,
            middleware: [],
            framework: 'fastapi',
            confidence: 'detected',
          });
          continue;
        }
        const flaskMatch = /^([\w.]+)\.route\(\s*['"]([^'"]+)['"](?:.*?methods\s*=\s*\[([^\]]+)\])?/.exec(
          dec.text,
        );
        if (flaskMatch) {
          const methodsRaw = flaskMatch[3]
            ? flaskMatch[3]
                .split(',')
                .map((m) => m.trim().replace(/['"]/g, '').toUpperCase())
                .filter(Boolean)
            : ['GET'];
          for (const m of methodsRaw) {
            apiEndpoints.push({
              id: createId('api'),
              method: (['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD'].includes(m)
                ? m
                : 'GET') as ApiEndpoint['method'],
              path: flaskMatch[2],
              filePath,
              line: dec.line,
              handler: name,
              middleware: [],
              framework: 'flask',
              confidence: 'detected',
            });
          }
        }
      }

      pendingDecorators = [];
      continue;
    }

    // Django path('route/', view)
    const djangoMatch = /(?:re_)?path\(\s*['"]([^'"]+)['"]\s*,\s*([A-Za-z_][\w.]*)/.exec(stripped);
    if (djangoMatch) {
      apiEndpoints.push({
        id: createId('api'),
        method: 'ALL',
        path: djangoMatch[1].startsWith('/') ? djangoMatch[1] : `/${djangoMatch[1]}`,
        filePath,
        line: lineNum,
        handler: djangoMatch[2],
        middleware: [],
        framework: 'django',
        confidence: 'inferred',
      });
    }

    pendingDecorators = [];
  }

  // If __all__ is defined, mark those as explicit exports
  if (allExports.length > 0) {
    const filtered = allExports.map((name) => ({ name, kind: 'named' as const, line: 1 }));
    exports.length = 0;
    exports.push(...filtered);
  }

  return {
    symbols,
    imports,
    exports,
    apiEndpoints,
    parseErrors,
  };
}
