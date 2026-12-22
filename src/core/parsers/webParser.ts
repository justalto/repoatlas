import type { ParseOutput } from './tsParser';
import type { RawImport, SymbolItem } from '../../types/atlas';
import { createId } from '../../lib/utils';

export function parseCss(filePath: string, content: string): ParseOutput {
  const imports: RawImport[] = [];
  const symbols: SymbolItem[] = [];
  const lines = content.split(/\r?\n/);

  const seenVars = new Set<string>();
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const importMatch = /@import\s+(?:url\()?['"]([^'"]+)['"]\)?/.exec(line);
    if (importMatch) {
      imports.push({
        specifier: importMatch[1],
        symbols: [],
        kind: 'asset',
        line: i + 1,
      });
    }

    const varMatches = line.matchAll(/(--[a-zA-Z0-9_-]+)\s*:/g);
    for (const m of varMatches) {
      if (!seenVars.has(m[1]) && seenVars.size < 40) {
        seenVars.add(m[1]);
        symbols.push({
          id: createId('sym'),
          name: m[1],
          kind: 'variable',
          filePath,
          line: i + 1,
          exported: true,
          confidence: 'detected',
        });
      }
    }
  }

  return { symbols, imports, exports: [], apiEndpoints: [], parseErrors: [] };
}

export function parseHtml(filePath: string, content: string): ParseOutput {
  const imports: RawImport[] = [];
  const symbols: SymbolItem[] = [];
  const parseErrors: string[] = [];

  if (typeof DOMParser !== 'undefined') {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(content, 'text/html');

      const title = doc.querySelector('title')?.textContent?.trim();
      if (title) {
        symbols.push({
          id: createId('sym'),
          name: title,
          kind: 'variable',
          filePath,
          line: 1,
          exported: true,
          confidence: 'detected',
        });
      }

      doc.querySelectorAll('script[src]').forEach((el) => {
        const src = el.getAttribute('src');
        if (src && !src.startsWith('http://') && !src.startsWith('https://')) {
          imports.push({ specifier: src, symbols: [], kind: 'asset', line: 1 });
        }
      });

      doc.querySelectorAll('link[rel="stylesheet"][href]').forEach((el) => {
        const href = el.getAttribute('href');
        if (href && !href.startsWith('http://') && !href.startsWith('https://')) {
          imports.push({ specifier: href, symbols: [], kind: 'asset', line: 1 });
        }
      });

      return { symbols, imports, exports: [], apiEndpoints: [], parseErrors };
    } catch {
      parseErrors.push('DOMParser failed; using fallback scan.');
    }
  }

  // Fallback for Worker / Node environments without DOMParser
  const lines = content.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const scriptMatch = /<script[^>]+src=["']([^"']+)["']/i.exec(line);
    if (scriptMatch && !scriptMatch[1].startsWith('http')) {
      imports.push({ specifier: scriptMatch[1], symbols: [], kind: 'asset', line: i + 1 });
    }
    const linkMatch = /<link[^>]+href=["']([^"']+\.css)["']/i.exec(line);
    if (linkMatch && !linkMatch[1].startsWith('http')) {
      imports.push({ specifier: linkMatch[1], symbols: [], kind: 'asset', line: i + 1 });
    }
  }

  return { symbols, imports, exports: [], apiEndpoints: [], parseErrors };
}
