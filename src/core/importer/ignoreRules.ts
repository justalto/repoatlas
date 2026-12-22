import type { SupportedLanguage } from '../../types/atlas';
import { getExtension, getFileName, normalizePath } from '../../lib/utils';

export const DEFAULT_MAX_FILE_SIZE = 300 * 1024; // 300 KB
export const DEFAULT_MAX_FILES = 320;

const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  '.hg',
  '.svn',
  'dist',
  'build',
  'out',
  '.next',
  '.nuxt',
  '.svelte-kit',
  '.turbo',
  '.cache',
  '.vite',
  'coverage',
  '__pycache__',
  '.venv',
  'venv',
  'env',
  '.pytest_cache',
  '.mypy_cache',
  '.idea',
  '.vscode',
  'vendor',
  'target',
  '.gradle',
  'Pods',
]);

const IGNORED_FILES = new Set([
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'bun.lockb',
  'poetry.lock',
  'uv.lock',
  'Pipfile.lock',
  'Cargo.lock',
  'composer.lock',
  '.DS_Store',
  'Thumbs.db',
]);

const SUPPORTED_EXTENSIONS: Record<string, SupportedLanguage> = {
  '.ts': 'typescript',
  '.mts': 'typescript',
  '.cts': 'typescript',
  '.tsx': 'tsx',
  '.js': 'javascript',
  '.mjs': 'javascript',
  '.cjs': 'javascript',
  '.jsx': 'jsx',
  '.py': 'python',
  '.pyw': 'python',
  '.json': 'json',
  '.css': 'css',
  '.scss': 'css',
  '.html': 'html',
  '.htm': 'html',
  '.md': 'markdown',
};

const BINARY_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.svg', '.bmp', '.avif',
  '.woff', '.woff2', '.ttf', '.eot', '.otf',
  '.mp3', '.wav', '.ogg', '.mp4', '.mov', '.webm', '.avi',
  '.pdf', '.zip', '.tar', '.gz', '.7z', '.rar', '.jar', '.exe', '.dll', '.so', '.dylib', '.wasm', '.pyc', '.db', '.sqlite',
]);

export function detectLanguage(path: string): SupportedLanguage {
  const ext = getExtension(path);
  return SUPPORTED_EXTENSIONS[ext] ?? 'other';
}

export function shouldIgnorePath(rawPath: string): { ignore: boolean; reason?: string } {
  const path = normalizePath(rawPath);
  if (!path) return { ignore: true, reason: 'empty' };

  const parts = path.split('/');
  for (let i = 0; i < parts.length - 1; i++) {
    if (IGNORED_DIRS.has(parts[i])) {
      return { ignore: true, reason: `ignored directory (${parts[i]})` };
    }
  }

  const fileName = getFileName(path);
  if (IGNORED_FILES.has(fileName) || fileName.endsWith('.min.js') || fileName.endsWith('.min.css') || fileName.endsWith('.map')) {
    return { ignore: true, reason: `generated or lockfile (${fileName})` };
  }

  const ext = getExtension(path);
  if (BINARY_EXTENSIONS.has(ext)) {
    return { ignore: true, reason: `binary or media (${ext})` };
  }

  const lang = detectLanguage(path);
  if (lang === 'other') {
    return { ignore: true, reason: 'unsupported extension' };
  }

  return { ignore: false };
}

export function isLikelyBinaryContent(content: string): boolean {
  const sample = content.slice(0, 1024);
  let nullCount = 0;
  for (let i = 0; i < sample.length; i++) {
    if (sample.charCodeAt(i) === 0) nullCount++;
  }
  return nullCount > 0;
}

export function stripCommonRoot(paths: string[]): string {
  if (paths.length === 0) return '';
  const split = paths.map((p) => normalizePath(p).split('/'));
  const first = split[0][0];
  if (!first || split.some((s) => s.length < 2 || s[0] !== first)) return '';
  return `${first}/`;
}
