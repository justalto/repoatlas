import type { ParseOutput } from './tsParser';
import { getFileName } from '../../lib/utils';

export function parseJson(filePath: string, content: string): ParseOutput & { tsconfigPaths?: Record<string, string[]> } {
  const fileName = getFileName(filePath).toLowerCase();
  const parseErrors: string[] = [];
  let data: Record<string, unknown> | null = null;

  try {
    const cleaned = fileName.includes('tsconfig')
      ? content.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/,\s*([}\]])/g, '$1')
      : content;
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      data = parsed as Record<string, unknown>;
    }
  } catch (err) {
    parseErrors.push(err instanceof Error ? err.message : 'Invalid JSON syntax');
  }

  const packageDeps: string[] = [];
  const packageDevDeps: string[] = [];
  const entryHints: string[] = [];
  const tsconfigPaths: Record<string, string[]> = {};

  if (data) {
    if (fileName === 'package.json') {
      if (data.dependencies && typeof data.dependencies === 'object') {
        packageDeps.push(...Object.keys(data.dependencies as Record<string, unknown>));
      }
      if (data.devDependencies && typeof data.devDependencies === 'object') {
        packageDevDeps.push(...Object.keys(data.devDependencies as Record<string, unknown>));
      }
      if (typeof data.main === 'string') entryHints.push(data.main);
      if (typeof data.module === 'string') entryHints.push(data.module);
      if (typeof data.bin === 'string') entryHints.push(data.bin);
    }

    if (fileName.includes('tsconfig') && data.compilerOptions && typeof data.compilerOptions === 'object') {
      const opts = data.compilerOptions as { paths?: Record<string, string[]> };
      if (opts.paths && typeof opts.paths === 'object') {
        for (const [k, v] of Object.entries(opts.paths)) {
          if (Array.isArray(v)) tsconfigPaths[k] = v.filter((x): x is string => typeof x === 'string');
        }
      }
    }
  }

  return {
    symbols: [],
    imports: [],
    exports: [],
    apiEndpoints: [],
    parseErrors,
    packageDeps: packageDeps.length ? packageDeps : undefined,
    packageDevDeps: packageDevDeps.length ? packageDevDeps : undefined,
    entryHints: entryHints.length ? entryHints : undefined,
    tsconfigPaths: Object.keys(tsconfigPaths).length ? tsconfigPaths : undefined,
  };
}
