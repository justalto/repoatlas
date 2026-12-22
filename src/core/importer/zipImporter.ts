import JSZip from 'jszip';
import type { RepoSnapshot, SourceFileInput } from '../../types/atlas';
import { createId, normalizePath } from '../../lib/utils';
import {
  DEFAULT_MAX_FILES,
  DEFAULT_MAX_FILE_SIZE,
  isLikelyBinaryContent,
  shouldIgnorePath,
  stripCommonRoot,
} from './ignoreRules';

export interface ImportOptions {
  maxFileSizeBytes?: number;
  maxFiles?: number;
  onProgress?: (percent: number, message: string) => void;
}

export async function importZipArchive(file: File, options: ImportOptions = {}): Promise<RepoSnapshot> {
  const maxFileSize = options.maxFileSizeBytes ?? DEFAULT_MAX_FILE_SIZE;
  const maxFiles = options.maxFiles ?? DEFAULT_MAX_FILES;

  options.onProgress?.(10, `Opening archive ${file.name}...`);
  const zip = await JSZip.loadAsync(file);

  const entryNames = Object.keys(zip.files).filter((name) => !zip.files[name].dir);
  if (entryNames.length === 0) {
    throw new Error('The ZIP archive appears to be empty.');
  }

  const commonPrefix = stripCommonRoot(entryNames);
  const candidates = entryNames.map((raw) => ({
    raw,
    clean: normalizePath(commonPrefix ? raw.slice(commonPrefix.length) : raw),
  }));

  const files: SourceFileInput[] = [];
  let ignoredCount = 0;
  let truncatedCount = 0;

  const eligible: { raw: string; clean: string }[] = [];
  for (const item of candidates) {
    const check = shouldIgnorePath(item.clean);
    if (check.ignore) {
      ignoredCount++;
    } else {
      eligible.push(item);
    }
  }

  if (eligible.length === 0) {
    throw new Error(
      'No supported source files were found in this ZIP archive (supported: JS, TS, JSX, TSX, Python, JSON, CSS, HTML, MD).',
    );
  }

  // Sort to prioritize src/ and root configs when capped
  eligible.sort((a, b) => {
    const aScore = a.clean.startsWith('src/') ? 0 : a.clean.includes('/') ? 1 : 0;
    const bScore = b.clean.startsWith('src/') ? 0 : b.clean.includes('/') ? 1 : 0;
    if (aScore !== bScore) return aScore - bScore;
    return a.clean.localeCompare(b.clean);
  });

  const limited = eligible.slice(0, maxFiles);
  if (eligible.length > maxFiles) {
    ignoredCount += eligible.length - maxFiles;
  }

  for (let i = 0; i < limited.length; i++) {
    const { raw, clean } = limited[i];
    const entry = zip.files[raw];
    const rawContent = await entry.async('string');

    if (isLikelyBinaryContent(rawContent)) {
      ignoredCount++;
      continue;
    }

    const byteSize = new TextEncoder().encode(rawContent).byteLength;
    const truncated = byteSize > maxFileSize;
    if (truncated) truncatedCount++;

    files.push({
      path: clean,
      content: truncated ? rawContent.slice(0, maxFileSize) : rawContent,
      size: byteSize,
      truncated,
    });

    if (i % 10 === 0 || i === limited.length - 1) {
      const pct = 15 + Math.round(((i + 1) / limited.length) * 80);
      options.onProgress?.(pct, `Extracting ${i + 1}/${limited.length} files...`);
    }
  }

  const baseName = file.name.replace(/\.zip$/i, '') || 'uploaded-archive';
  return {
    id: createId('zip'),
    name: baseName,
    source: 'zip',
    description: `Imported locally from ${file.name} (${files.length} files analyzed in browser).`,
    files,
    ignoredCount,
    truncatedCount,
    importedAt: Date.now(),
  };
}
