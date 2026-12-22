import type { RepoSnapshot, SourceFileInput } from '../../types/atlas';
import { createId, normalizePath } from '../../lib/utils';
import {
  DEFAULT_MAX_FILES,
  DEFAULT_MAX_FILE_SIZE,
  isLikelyBinaryContent,
  shouldIgnorePath,
  stripCommonRoot,
} from './ignoreRules';
import type { ImportOptions } from './zipImporter';

export async function importLocalFiles(
  fileList: FileList | File[],
  options: ImportOptions = {},
): Promise<RepoSnapshot> {
  const maxFileSize = options.maxFileSizeBytes ?? DEFAULT_MAX_FILE_SIZE;
  const maxFiles = options.maxFiles ?? DEFAULT_MAX_FILES;
  const arr = Array.from(fileList);

  if (arr.length === 0) {
    throw new Error('No files were selected.');
  }

  const rawPaths = arr.map((f) => (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name);
  const commonPrefix = stripCommonRoot(rawPaths);
  const rootLabel = commonPrefix ? commonPrefix.replace(/\/$/, '') : 'local-project';

  const files: SourceFileInput[] = [];
  let ignoredCount = 0;
  let truncatedCount = 0;

  const eligible: { file: File; path: string }[] = [];
  for (let i = 0; i < arr.length; i++) {
    const clean = normalizePath(commonPrefix ? rawPaths[i].slice(commonPrefix.length) : rawPaths[i]);
    const check = shouldIgnorePath(clean);
    if (check.ignore) {
      ignoredCount++;
    } else {
      eligible.push({ file: arr[i], path: clean });
    }
  }

  if (eligible.length === 0) {
    throw new Error('No supported source files found in the selected folder/files.');
  }

  const limited = eligible.slice(0, maxFiles);
  if (eligible.length > maxFiles) {
    ignoredCount += eligible.length - maxFiles;
  }

  for (let i = 0; i < limited.length; i++) {
    const { file, path } = limited[i];
    const truncated = file.size > maxFileSize;
    if (truncated) truncatedCount++;
    const slice = truncated ? file.slice(0, maxFileSize) : file;
    const text = await slice.text();

    if (isLikelyBinaryContent(text)) {
      ignoredCount++;
      continue;
    }

    files.push({
      path,
      content: text,
      size: file.size,
      truncated,
    });

    if (i % 8 === 0 || i === limited.length - 1) {
      options.onProgress?.(
        10 + Math.round(((i + 1) / limited.length) * 85),
        `Reading ${i + 1}/${limited.length} local files...`,
      );
    }
  }

  return {
    id: createId('local'),
    name: rootLabel,
    source: 'local',
    description: `Imported locally from disk (${files.length} files analyzed, never uploaded).`,
    files,
    ignoredCount,
    truncatedCount,
    importedAt: Date.now(),
  };
}
