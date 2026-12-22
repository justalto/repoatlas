import ts from 'typescript';
import type {
  ApiEndpoint,
  RawExport,
  RawImport,
  SupportedLanguage,
  SymbolItem,
} from '../../types/atlas';
import { createId } from '../../lib/utils';

export interface ParseOutput {
  symbols: SymbolItem[];
  imports: RawImport[];
  exports: RawExport[];
  apiEndpoints: ApiEndpoint[];
  parseErrors: string[];
  packageDeps?: string[];
  packageDevDeps?: string[];
  entryHints?: string[];
}

function getLine(sourceFile: ts.SourceFile, node: ts.Node): number {
  return sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
}

function hasExportModifier(node: ts.Node): boolean {
  if (!ts.canHaveModifiers(node)) return false;
  const mods = ts.getModifiers(node);
  return Boolean(mods?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword));
}

function hasDefaultModifier(node: ts.Node): boolean {
  if (!ts.canHaveModifiers(node)) return false;
  const mods = ts.getModifiers(node);
  return Boolean(mods?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword));
}

function nodeContainsJsx(node: ts.Node): boolean {
  let found = false;
  const visit = (n: ts.Node) => {
    if (found) return;
    if (
      ts.isJsxElement(n) ||
      ts.isJsxSelfClosingElement(n) ||
      ts.isJsxFragment(n)
    ) {
      found = true;
      return;
    }
    ts.forEachChild(n, visit);
  };
  visit(node);
  return found;
}

function isPascalCase(name: string): boolean {
  return /^[A-Z][a-zA-Z0-9]*$/.test(name);
}

function isHookName(name: string): boolean {
  return /^use[A-Z]/.test(name);
}

function extractStringLiteral(node: ts.Expression | undefined): string | null {
  if (!node) return null;
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text;
  }
  return null;
}

function detectNextJsRouteEndpoints(
  filePath: string,
  exports: RawExport[],
  symbols: SymbolItem[],
): ApiEndpoint[] {
  const norm = filePath.replace(/\\/g, '/');
  const isAppRoute = /(?:^|\/)app\/(.+)\/route\.(ts|tsx|js|jsx|mjs)$/.exec(norm);
  const isPagesApi = /(?:^|\/)pages\/api\/(.+)\.(ts|tsx|js|jsx|mjs)$/.exec(norm);

  const endpoints: ApiEndpoint[] = [];
  const methods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD'] as const;

  if (isAppRoute) {
    const routePath = '/' + isAppRoute[1].replace(/\[([^\]]+)\]/g, ':$1').replace(/\([^)]+\)\/?/g, '');
    for (const exp of exports) {
      if ((methods as readonly string[]).includes(exp.name)) {
        endpoints.push({
          id: createId('api'),
          method: exp.name as ApiEndpoint['method'],
          path: routePath || '/',
          filePath,
          line: exp.line,
          handler: exp.name,
          middleware: [],
          framework: 'nextjs',
          confidence: 'detected',
        });
      }
    }
  } else if (isPagesApi) {
    const cleaned = isPagesApi[1].replace(/\/index$/, '').replace(/\[([^\]]+)\]/g, ':$1');
    const handler = symbols.find((s) => s.exported)?.name || 'default';
    endpoints.push({
      id: createId('api'),
      method: 'ALL',
      path: `/api/${cleaned}`,
      filePath,
      line: 1,
      handler,
      middleware: [],
      framework: 'nextjs',
      confidence: 'detected',
    });
  }

  return endpoints;
}

const HTTP_METHODS = new Set(['get', 'post', 'put', 'patch', 'delete', 'options', 'head', 'all']);

export function parseTypeScriptOrJs(
  filePath: string,
  content: string,
  language: SupportedLanguage,
): ParseOutput {
  const scriptKind =
    language === 'tsx'
      ? ts.ScriptKind.TSX
      : language === 'jsx'
        ? ts.ScriptKind.JSX
        : language === 'javascript'
          ? ts.ScriptKind.JS
          : ts.ScriptKind.TS;

  const sourceFile = ts.createSourceFile(filePath, content, ts.ScriptTarget.Latest, true, scriptKind);

  const symbols: SymbolItem[] = [];
  const imports: RawImport[] = [];
  const exports: RawExport[] = [];
  const apiEndpoints: ApiEndpoint[] = [];
  const parseErrors: string[] = [];

  // Capture syntax diagnostics if available
  const diagnostics = (sourceFile as unknown as { parseDiagnostics?: ts.Diagnostic[] }).parseDiagnostics;
  if (diagnostics && diagnostics.length > 0) {
    for (const d of diagnostics.slice(0, 5)) {
      const msg = ts.flattenDiagnosticMessageText(d.messageText, ' ');
      parseErrors.push(msg);
    }
  }

  const visit = (node: ts.Node) => {
    // Static imports
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const spec = node.moduleSpecifier.text;
      const importedSymbols: string[] = [];
      const clause = node.importClause;
      const isTypeOnly = Boolean(clause?.isTypeOnly);

      if (clause) {
        if (clause.name) importedSymbols.push(clause.name.text);
        if (clause.namedBindings) {
          if (ts.isNamespaceImport(clause.namedBindings)) {
            importedSymbols.push(`* as ${clause.namedBindings.name.text}`);
          } else if (ts.isNamedImports(clause.namedBindings)) {
            for (const el of clause.namedBindings.elements) {
              importedSymbols.push(el.name.text);
            }
          }
        }
      }

      imports.push({
        specifier: spec,
        symbols: importedSymbols,
        kind: 'static',
        line: getLine(sourceFile, node),
        isTypeOnly,
      });
    }

    // Re-exports & export declarations
    if (ts.isExportDeclaration(node)) {
      const line = getLine(sourceFile, node);
      const source = node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)
        ? node.moduleSpecifier.text
        : undefined;

      if (source) {
        const reNames: string[] = [];
        if (node.exportClause && ts.isNamedExports(node.exportClause)) {
          for (const el of node.exportClause.elements) {
            reNames.push(el.name.text);
            exports.push({ name: el.name.text, kind: 're-export', source, line });
          }
        } else {
          exports.push({ name: '*', kind: 'namespace', source, line });
        }
        imports.push({
          specifier: source,
          symbols: reNames,
          kind: 're-export',
          line,
          isTypeOnly: node.isTypeOnly,
        });
      } else if (node.exportClause && ts.isNamedExports(node.exportClause)) {
        for (const el of node.exportClause.elements) {
          exports.push({ name: el.name.text, kind: 'named', line });
        }
      }
    }

    // export default ...
    if (ts.isExportAssignment(node) && !node.isExportEquals) {
      const name = ts.isIdentifier(node.expression) ? node.expression.text : 'default';
      exports.push({ name, kind: 'default', line: getLine(sourceFile, node) });
    }

    // Function declarations
    if (ts.isFunctionDeclaration(node) && node.name) {
      const name = node.name.text;
      const exported = hasExportModifier(node);
      const isDefault = hasDefaultModifier(node);
      const isComp = (language === 'tsx' || language === 'jsx' || isPascalCase(name)) && nodeContainsJsx(node);
      const kind: SymbolItem['kind'] = isComp ? 'component' : isHookName(name) ? 'hook' : 'function';
      const params = node.parameters.map((p) => p.name.getText(sourceFile)).join(', ');

      symbols.push({
        id: createId('sym'),
        name,
        kind,
        filePath,
        line: getLine(sourceFile, node),
        exported,
        signature: `${name}(${params.slice(0, 60)})`,
        confidence: 'detected',
      });

      if (exported) {
        exports.push({ name, kind: isDefault ? 'default' : 'named', line: getLine(sourceFile, node) });
      }
    }

    // Class declarations
    if (ts.isClassDeclaration(node) && node.name) {
      const name = node.name.text;
      const exported = hasExportModifier(node);
      const isDefault = hasDefaultModifier(node);
      const line = getLine(sourceFile, node);

      symbols.push({
        id: createId('sym'),
        name,
        kind: 'class',
        filePath,
        line,
        exported,
        confidence: 'detected',
      });

      if (exported) {
        exports.push({ name, kind: isDefault ? 'default' : 'named', line });
      }

      for (const member of node.members) {
        if (ts.isMethodDeclaration(member) && member.name) {
          symbols.push({
            id: createId('sym'),
            name: `${name}.${member.name.getText(sourceFile)}`,
            kind: 'method',
            filePath,
            line: getLine(sourceFile, member),
            exported: false,
            confidence: 'detected',
          });
        }
      }
    }

    // Interfaces & type aliases
    if (ts.isInterfaceDeclaration(node)) {
      const exported = hasExportModifier(node);
      const line = getLine(sourceFile, node);
      symbols.push({
        id: createId('sym'),
        name: node.name.text,
        kind: 'interface',
        filePath,
        line,
        exported,
        confidence: 'detected',
      });
      if (exported) exports.push({ name: node.name.text, kind: 'named', line });
    }

    if (ts.isTypeAliasDeclaration(node)) {
      const exported = hasExportModifier(node);
      const line = getLine(sourceFile, node);
      symbols.push({
        id: createId('sym'),
        name: node.name.text,
        kind: 'type',
        filePath,
        line,
        exported,
        confidence: 'detected',
      });
      if (exported) exports.push({ name: node.name.text, kind: 'named', line });
    }

    // Top-level variable declarations (arrow functions, React components, constants)
    if (ts.isVariableStatement(node)) {
      const exported = hasExportModifier(node);
      for (const decl of node.declarationList.declarations) {
        if (!ts.isIdentifier(decl.name)) continue;
        const name = decl.name.text;
        const line = getLine(sourceFile, decl);
        const init = decl.initializer;

        if (init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init))) {
          const isComp = isPascalCase(name) && nodeContainsJsx(init);
          const kind: SymbolItem['kind'] = isComp ? 'component' : isHookName(name) ? 'hook' : 'function';
          const params = init.parameters.map((p) => p.name.getText(sourceFile)).join(', ');
          symbols.push({
            id: createId('sym'),
            name,
            kind,
            filePath,
            line,
            exported,
            signature: `${name}(${params.slice(0, 60)})`,
            confidence: 'detected',
          });
        } else if (exported) {
          symbols.push({
            id: createId('sym'),
            name,
            kind: 'variable',
            filePath,
            line,
            exported: true,
            confidence: 'detected',
          });
        }

        if (exported) {
          exports.push({ name, kind: 'named', line });
        }
      }
    }

    // Call expressions: require(), dynamic import(), Express/Fastify/Hono routes
    if (ts.isCallExpression(node)) {
      const expr = node.expression;
      const args = node.arguments;

      // Dynamic import('...')
      if (expr.kind === ts.SyntaxKind.ImportKeyword && args.length >= 1) {
        const spec = extractStringLiteral(args[0]);
        if (spec) {
          imports.push({
            specifier: spec,
            symbols: [],
            kind: 'dynamic',
            line: getLine(sourceFile, node),
          });
        }
      }

      // CommonJS require('...')
      if (ts.isIdentifier(expr) && expr.text === 'require' && args.length === 1) {
        const spec = extractStringLiteral(args[0]);
        if (spec) {
          imports.push({
            specifier: spec,
            symbols: [],
            kind: 'require',
            line: getLine(sourceFile, node),
          });
        }
      }

      // Express / Fastify / Hono style route calls: app.get('/path', mw, handler)
      if (ts.isPropertyAccessExpression(expr)) {
        const methodName = expr.name.text.toLowerCase();
        const objText = expr.expression.getText(sourceFile).toLowerCase();

        if (
          HTTP_METHODS.has(methodName) &&
          args.length >= 2 &&
          (objText.includes('app') ||
            objText.includes('router') ||
            objText.includes('server') ||
            objText.includes('api') ||
            objText.includes('fastify') ||
            objText.includes('route') ||
            objText === 'r')
        ) {
          const routePath = extractStringLiteral(args[0]);
          if (routePath && routePath.startsWith('/')) {
            const handlerArgs = args.slice(1);
            const lastArg = handlerArgs[handlerArgs.length - 1];
            const middleware = handlerArgs
              .slice(0, -1)
              .map((a) => (ts.isIdentifier(a) ? a.text : a.getText(sourceFile).slice(0, 32)));
            const handler = ts.isIdentifier(lastArg)
              ? lastArg.text
              : ts.isPropertyAccessExpression(lastArg)
                ? lastArg.getText(sourceFile)
                : 'inlineHandler';
            const controllerRef = handler.includes('.') ? handler.split('.')[0] : undefined;
            const framework: ApiEndpoint['framework'] = objText.includes('fastify')
              ? 'fastify'
              : objText.includes('hono')
                ? 'hono'
                : 'express';

            apiEndpoints.push({
              id: createId('api'),
              method: methodName.toUpperCase() as ApiEndpoint['method'],
              path: routePath,
              filePath,
              line: getLine(sourceFile, node),
              handler,
              middleware,
              framework,
              confidence: 'detected',
              controllerRef,
            });
          }
        }
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(sourceFile);

  // Merge Next.js file-convention routes if detected
  apiEndpoints.push(...detectNextJsRouteEndpoints(filePath, exports, symbols));

  return {
    symbols,
    imports,
    exports,
    apiEndpoints,
    parseErrors,
  };
}
