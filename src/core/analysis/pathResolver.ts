import { getDirectory, normalizePath } from '../../lib/utils';

const JS_EXTENSIONS = ['.ts', '.tsx', '.js', '.jsx', '.mts', '.cts', '.mjs', '.cjs', '.json'];

export function joinPosix(baseDir: string, relative: string): string {
  const parts = (baseDir ? `${baseDir}/${relative}` : relative).split('/');
  const resolved: string[] = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') {
      resolved.pop();
    } else {
      resolved.push(part);
    }
  }
  return resolved.join('/');
}

export interface ResolveResult {
  target: string;
  targetType: 'internal' | 'external';
  confidence: 'detected' | 'inferred';
}

export function resolveImportPath(
  fromPath: string,
  specifier: string,
  kind: 'static' | 'dynamic' | 'require' | 're-export' | 'asset' | 'python',
  allPaths: Set<string>,
  tsconfigPaths: Record<string, string[]>,
): ResolveResult {
  const spec = specifier.trim();
  const fromDir = getDirectory(fromPath);

  const tryCandidates = (base: string): string | null => {
    const clean = normalizePath(base);
    if (allPaths.has(clean)) return clean;

    for (const ext of JS_EXTENSIONS) {
      if (allPaths.has(clean + ext)) return clean + ext;
      if (allPaths.has(`${clean}/index${ext}`)) return `${clean}/index${ext}`;
    }

    // Handle .js -> .ts ESM import mapping (common in NodeNext / TS)
    if (clean.endsWith('.js') || clean.endsWith('.mjs')) {
      const stem = clean.replace(/\.(js|mjs)$/, '');
      for (const ext of ['.ts', '.tsx', '.mts']) {
        if (allPaths.has(stem + ext)) return stem + ext;
      }
    }

    // Python module resolution
    if (kind === 'python') {
      const pyPath = clean.replace(/\./g, '/');
      if (allPaths.has(`${pyPath}.py`)) return `${pyPath}.py`;
      if (allPaths.has(`${pyPath}/__init__.py`)) return `${pyPath}/__init__.py`;
    }
    return null;
  };

  // Relative Python imports (e.g. from .utils import x, from ..core import y)
  if (kind === 'python' && spec.startsWith('.')) {
    const dotCount = spec.match(/^\.+/)?.[0].length ?? 1;
    const remainder = spec.slice(dotCount);
    const parentUp = '../'.repeat(Math.max(0, dotCount - 1));
    const joined = joinPosix(fromDir, `${parentUp}${remainder.replace(/\./g, '/')}`);
    const hit = tryCandidates(joined);
    if (hit) return { target: hit, targetType: 'internal', confidence: 'detected' };
  }

  // Relative JS/TS/CSS/HTML imports
  if (spec.startsWith('./') || spec.startsWith('../')) {
    const joined = joinPosix(fromDir, spec);
    const hit = tryCandidates(joined);
    if (hit) return { target: hit, targetType: 'internal', confidence: 'detected' };
    return { target: joined, targetType: 'external', confidence: 'inferred' };
  }

  // Root-relative asset path (e.g. /src/main.tsx)
  if (spec.startsWith('/')) {
    const hit = tryCandidates(spec.slice(1));
    if (hit) return { target: hit, targetType: 'internal', confidence: 'detected' };
  }

  // tsconfig path aliases (e.g. @/* -> src/*)
  for (const [pattern, targets] of Object.entries(tsconfigPaths)) {
    const prefix = pattern.replace(/\*$/, '');
    if (spec.startsWith(prefix)) {
      const rest = spec.slice(prefix.length);
      for (const targetPattern of targets) {
        const mapped = targetPattern.replace(/\*$/, rest).replace(/^\.\//, '');
        const hit = tryCandidates(mapped);
        if (hit) return { target: hit, targetType: 'internal', confidence: 'inferred' };
      }
    }
  }

  // Common @/ or ~/ alias fallback when tsconfig is absent
  if (spec.startsWith('@/') || spec.startsWith('~/')) {
    const hit = tryCandidates(`src/${spec.slice(2)}`) ?? tryCandidates(spec.slice(2));
    if (hit) return { target: hit, targetType: 'internal', confidence: 'inferred' };
  }

  // Absolute Python local module lookup (e.g. from services.auth import ...)
  if (kind === 'python') {
    const asPath = spec.replace(/\./g, '/');
    const hit =
      tryCandidates(asPath) ??
      tryCandidates(`src/${asPath}`) ??
      tryCandidates(`app/${asPath}`);
    if (hit) return { target: hit, targetType: 'internal', confidence: 'inferred' };
  }

  // External package name normalization (keep scope for @scope/pkg)
  const parts = spec.split('/');
  const pkgName = spec.startsWith('@') && parts.length >= 2 ? `${parts[0]}/${parts[1]}` : parts[0];
  return {
    target: kind === 'python' ? spec.split('.')[0] : pkgName,
    targetType: 'external',
    confidence: 'detected',
  };
}
