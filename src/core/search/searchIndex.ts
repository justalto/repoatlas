import type {
  ApiEndpoint,
  ParsedFile,
  SearchDocument,
} from '../../types/atlas';
import { LANGUAGE_LABELS } from '../../lib/utils';

export function buildSearchIndex(
  files: ParsedFile[],
  apiEndpoints: ApiEndpoint[],
  externalPackages: { name: string; count: number; files: string[] }[],
): SearchDocument[] {
  const docs: SearchDocument[] = [];

  for (const file of files) {
    docs.push({
      id: `file:${file.path}`,
      type: 'file',
      title: file.name,
      subtitle: file.path,
      filePath: file.path,
      badge: LANGUAGE_LABELS[file.language],
      targetView: 'files',
    });

    docs.push({
      id: `mod:${file.path}`,
      type: 'module',
      title: file.name,
      subtitle: `${file.path} · ${file.layer}`,
      filePath: file.path,
      badge: file.layer,
      targetView: 'architecture',
    });

    for (const sym of file.symbols) {
      docs.push({
        id: `sym:${sym.id}`,
        type: 'symbol',
        title: sym.name,
        subtitle: `${file.path}:${sym.line}`,
        filePath: file.path,
        line: sym.line,
        badge: sym.kind,
        targetView: 'files',
      });
    }
  }

  for (const ep of apiEndpoints) {
    docs.push({
      id: `api:${ep.id}`,
      type: 'api',
      title: `${ep.method} ${ep.path}`,
      subtitle: `${ep.handler} · ${ep.filePath}:${ep.line}`,
      filePath: ep.filePath,
      line: ep.line,
      badge: ep.framework,
      targetView: 'api',
    });
  }

  for (const pkg of externalPackages.slice(0, 80)) {
    docs.push({
      id: `pkg:${pkg.name}`,
      type: 'package',
      title: pkg.name,
      subtitle: `External package · ${pkg.count} import${pkg.count === 1 ? '' : 's'}`,
      filePath: pkg.files[0] ?? '',
      badge: 'package',
      targetView: 'dependencies',
    });
  }

  return docs;
}

export function querySearchIndex(index: SearchDocument[], query: string, limit = 30): SearchDocument[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    // Show diverse top suggestions
    return [
      ...index.filter((d) => d.type === 'api').slice(0, 4),
      ...index.filter((d) => d.type === 'file').slice(0, 8),
      ...index.filter((d) => d.type === 'symbol').slice(0, 6),
    ].slice(0, limit);
  }

  const scored: { doc: SearchDocument; score: number }[] = [];
  for (const doc of index) {
    const titleLower = doc.title.toLowerCase();
    const subLower = doc.subtitle.toLowerCase();
    let score = 0;

    if (titleLower === q) score = 100;
    else if (titleLower.startsWith(q)) score = 70;
    else if (titleLower.includes(q)) score = 45;
    else if (subLower.includes(q)) score = 20;
    else continue;

    if (doc.type === 'api') score += 8;
    if (doc.type === 'file') score += 6;
    if (doc.type === 'symbol') score += 4;
    scored.push({ doc, score });
  }

  scored.sort((a, b) => b.score - a.score || a.doc.title.length - b.doc.title.length);
  return scored.slice(0, limit).map((s) => s.doc);
}
