import type { RepoSnapshot, SourceFileInput } from '../../types/atlas';
import { createId, normalizePath } from '../../lib/utils';
import {
  DEFAULT_MAX_FILES,
  DEFAULT_MAX_FILE_SIZE,
  isLikelyBinaryContent,
  shouldIgnorePath,
} from './ignoreRules';

export interface ParsedGitHubUrl {
  owner: string;
  repo: string;
  branch?: string;
  normalizedUrl: string;
}

export interface GitHubImportOptions {
  token?: string;
  maxFileSizeBytes?: number;
  maxFiles?: number;
  onProgress?: (percent: number, message: string, detail?: string) => void;
}

export interface GitHubRateInfo {
  remaining: number | null;
  limit: number | null;
  resetAt: number | null;
}

export class GitHubImportError extends Error {
  code: 'INVALID_URL' | 'NOT_FOUND' | 'RATE_LIMITED' | 'PRIVATE_OR_FORBIDDEN' | 'EMPTY_REPO' | 'NETWORK';
  rateInfo?: GitHubRateInfo;

  constructor(
    message: string,
    code: GitHubImportError['code'],
    rateInfo?: GitHubRateInfo,
  ) {
    super(message);
    this.name = 'GitHubImportError';
    this.code = code;
    this.rateInfo = rateInfo;
  }
}

export function parseGitHubUrl(input: string): ParsedGitHubUrl {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new GitHubImportError('Please enter a GitHub repository URL or owner/repo shorthand.', 'INVALID_URL');
  }

  // Allow owner/repo shorthand
  const shortMatch = trimmed.match(/^([a-zA-Z0-9_.-]+)\/([a-zA-Z0-9_.-]+?)(?:\.git)?$/);
  if (shortMatch) {
    const [, owner, repo] = shortMatch;
    return { owner, repo, normalizedUrl: `https://github.com/${owner}/${repo}` };
  }

  let url: URL;
  try {
    url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
  } catch {
    throw new GitHubImportError('Invalid URL format. Example: https://github.com/vercel/swr', 'INVALID_URL');
  }

  const host = url.hostname.toLowerCase();
  if (host !== 'github.com' && host !== 'www.github.com') {
    throw new GitHubImportError('Only public github.com repository URLs are supported.', 'INVALID_URL');
  }

  const segments = url.pathname.split('/').filter(Boolean);
  if (segments.length < 2) {
    throw new GitHubImportError('URL must include both owner and repository name.', 'INVALID_URL');
  }

  const owner = segments[0];
  const repo = segments[1].replace(/\.git$/i, '');
  let branch: string | undefined;

  if ((segments[2] === 'tree' || segments[2] === 'blob') && segments[3]) {
    branch = decodeURIComponent(segments[3]);
  }

  return {
    owner,
    repo,
    branch,
    normalizedUrl: `https://github.com/${owner}/${repo}`,
  };
}

function readRateInfo(headers: Headers): GitHubRateInfo {
  const rem = headers.get('x-ratelimit-remaining');
  const lim = headers.get('x-ratelimit-limit');
  const rst = headers.get('x-ratelimit-reset');
  return {
    remaining: rem ? Number(rem) : null,
    limit: lim ? Number(lim) : null,
    resetAt: rst ? Number(rst) * 1000 : null,
  };
}

function buildHeaders(token?: string): HeadersInit {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
  };
  if (token?.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }
  return headers;
}

interface GitHubTreeEntry {
  path: string;
  mode: string;
  type: 'blob' | 'tree' | 'commit';
  size?: number;
  sha: string;
}

export async function importGitHubRepository(
  rawUrl: string,
  options: GitHubImportOptions = {},
): Promise<{ snapshot: RepoSnapshot; rateInfo: GitHubRateInfo }> {
  const parsed = parseGitHubUrl(rawUrl);
  const maxFileSize = options.maxFileSizeBytes ?? DEFAULT_MAX_FILE_SIZE;
  const maxFiles = options.maxFiles ?? DEFAULT_MAX_FILES;
  const headers = buildHeaders(options.token);

  options.onProgress?.(6, `Connecting to ${parsed.owner}/${parsed.repo}...`);

  let repoResp: Response;
  try {
    repoResp = await fetch(`https://api.github.com/repos/${parsed.owner}/${parsed.repo}`, { headers });
  } catch {
    throw new GitHubImportError(
      'Unable to reach GitHub API from your browser. Check your network connection or try uploading a ZIP archive instead.',
      'NETWORK',
    );
  }

  const rateInfo = readRateInfo(repoResp.headers);
  if (repoResp.status === 404) {
    throw new GitHubImportError(
      `Repository "${parsed.owner}/${parsed.repo}" was not found or is private. Public repositories work without a token.`,
      'NOT_FOUND',
      rateInfo,
    );
  }
  if (repoResp.status === 403) {
    if (rateInfo.remaining === 0) {
      const resetMsg = rateInfo.resetAt
        ? ` Resets around ${new Date(rateInfo.resetAt).toLocaleTimeString()}.`
        : '';
      throw new GitHubImportError(
        `GitHub API rate limit reached (60 requests/hr unauthenticated).${resetMsg} Add an optional read-only token in Settings or import a ZIP archive.`,
        'RATE_LIMITED',
        rateInfo,
      );
    }
    throw new GitHubImportError(
      'Access to this repository was forbidden by GitHub.',
      'PRIVATE_OR_FORBIDDEN',
      rateInfo,
    );
  }
  if (!repoResp.ok) {
    throw new GitHubImportError(`GitHub API returned HTTP ${repoResp.status}.`, 'NETWORK', rateInfo);
  }

  const repoMeta = (await repoResp.json()) as {
    default_branch?: string;
    description?: string | null;
    name?: string;
    size?: number;
  };
  const branch = parsed.branch || repoMeta.default_branch || 'main';

  options.onProgress?.(16, `Fetching file tree for ${branch}...`);

  const treeResp = await fetch(
    `https://api.github.com/repos/${parsed.owner}/${parsed.repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
    { headers },
  );
  const treeRateInfo = readRateInfo(treeResp.headers);

  if (!treeResp.ok) {
    if (treeResp.status === 403 && treeRateInfo.remaining === 0) {
      throw new GitHubImportError('GitHub API rate limit reached while loading the file tree.', 'RATE_LIMITED', treeRateInfo);
    }
    if (treeResp.status === 404 || treeResp.status === 409) {
      throw new GitHubImportError(`Branch "${branch}" was not found or repository is empty.`, 'EMPTY_REPO', treeRateInfo);
    }
    throw new GitHubImportError(`Failed to fetch repository tree (HTTP ${treeResp.status}).`, 'NETWORK', treeRateInfo);
  }

  const treeJson = (await treeResp.json()) as { tree?: GitHubTreeEntry[]; truncated?: boolean };
  const entries = (treeJson.tree ?? []).filter((e) => e.type === 'blob');

  if (entries.length === 0) {
    throw new GitHubImportError('This repository has no readable files.', 'EMPTY_REPO', treeRateInfo);
  }

  let ignoredCount = 0;
  let truncatedCount = 0;
  const eligible: GitHubTreeEntry[] = [];

  for (const entry of entries) {
    const clean = normalizePath(entry.path);
    const check = shouldIgnorePath(clean);
    if (check.ignore) {
      ignoredCount++;
      continue;
    }
    eligible.push({ ...entry, path: clean });
  }

  if (eligible.length === 0) {
    throw new GitHubImportError(
      'No supported source files were found in this repository.',
      'EMPTY_REPO',
      treeRateInfo,
    );
  }

  // Prioritize entry files, package.json, tsconfig, src/ files to preserve architecture signal
  const priorityScore = (p: string): number => {
    const lower = p.toLowerCase();
    if (lower === 'package.json' || lower === 'tsconfig.json' || lower === 'pyproject.toml' || lower === 'readme.md') return 0;
    if (lower.startsWith('src/') || lower.startsWith('app/') || lower.startsWith('lib/') || lower.startsWith('api/')) return 1;
    if (lower.includes('test') || lower.includes('spec')) return 3;
    return 2;
  };

  eligible.sort((a, b) => {
    const pa = priorityScore(a.path);
    const pb = priorityScore(b.path);
    if (pa !== pb) return pa - pb;
    return a.path.localeCompare(b.path);
  });

  // Cap fetches conservatively for unauthenticated rate limits (raw.githubusercontent.com doesn't consume API quota!)
  const selected = eligible.slice(0, Math.min(maxFiles, 180));
  if (eligible.length > selected.length) {
    ignoredCount += eligible.length - selected.length;
  }

  const files: SourceFileInput[] = [];
  const concurrency = 8;
  let completed = 0;

  // Fetch file contents from raw.githubusercontent.com (avoids burning the 60/hr API quota!)
  const fetchOne = async (entry: GitHubTreeEntry): Promise<void> => {
    try {
      const encodedPath = entry.path.split('/').map(encodeURIComponent).join('/');
      const rawFileUrl = `https://raw.githubusercontent.com/${parsed.owner}/${parsed.repo}/${encodeURIComponent(branch)}/${encodedPath}`;
      const resp = await fetch(rawFileUrl, options.token?.trim() ? { headers: { Authorization: `Bearer ${options.token.trim()}` } } : undefined);
      if (!resp.ok) {
        ignoredCount++;
        return;
      }
      const content = await resp.text();
      if (isLikelyBinaryContent(content)) {
        ignoredCount++;
        return;
      }
      const size = entry.size ?? new TextEncoder().encode(content).byteLength;
      const truncated = size > maxFileSize || content.length > maxFileSize;
      if (truncated) truncatedCount++;
      files.push({
        path: entry.path,
        content: truncated ? content.slice(0, maxFileSize) : content,
        size,
        truncated,
      });
    } catch {
      ignoredCount++;
    } finally {
      completed++;
      if (completed % 5 === 0 || completed === selected.length) {
        const pct = 22 + Math.round((completed / selected.length) * 74);
        options.onProgress?.(pct, `Fetching source files (${completed}/${selected.length})...`, entry.path);
      }
    }
  };

  for (let i = 0; i < selected.length; i += concurrency) {
    await Promise.all(selected.slice(i, i + concurrency).map(fetchOne));
  }

  if (files.length === 0) {
    throw new GitHubImportError(
      'Unable to download source file contents from GitHub. Try uploading a ZIP archive of the repository.',
      'NETWORK',
      treeRateInfo,
    );
  }

  return {
    snapshot: {
      id: createId('gh'),
      name: `${parsed.owner}/${parsed.repo}`,
      source: 'github',
      sourceUrl: parsed.normalizedUrl,
      owner: parsed.owner,
      repoName: parsed.repo,
      branch,
      description: repoMeta.description ?? `Public GitHub repository ${parsed.owner}/${parsed.repo}`,
      files,
      ignoredCount,
      truncatedCount,
      importedAt: Date.now(),
    },
    rateInfo: treeRateInfo,
  };
}
