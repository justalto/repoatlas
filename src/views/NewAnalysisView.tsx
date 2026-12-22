import React, { useRef, useState } from 'react';
import {
  Upload,
  FolderOpen,
  Play,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Info,
} from 'lucide-react';
import { GitHubIcon } from '../components/layout/BrandLogo';
import type { AnalysisProgress, RepoSnapshot } from '../types/atlas';
import { Badge, Button, Card, Input } from '../components/ui/primitives';
import { SAMPLE_REPOS } from '../data/samples/sampleRepos';
import {
  importGitHubRepository,
  type GitHubRateInfo,
} from '../core/importer/githubImporter';
import { importZipArchive } from '../core/importer/zipImporter';
import { importLocalFiles } from '../core/importer/localFilesImporter';
import { cn } from '../lib/utils';

interface NewAnalysisViewProps {
  githubToken: string;
  maxFileSizeBytes: number;
  maxFiles: number;
  onAnalyzeSnapshot: (snapshot: RepoSnapshot) => Promise<void>;
  progress: AnalysisProgress | null;
  analyzing: boolean;
}

const QUICK_GITHUB_EXAMPLES = [
  'vercel/swr',
  'pmndrs/zustand',
  'colinhacks/zod',
  'tiangolo/fastapi',
];

export const NewAnalysisView: React.FC<NewAnalysisViewProps> = ({
  githubToken,
  maxFileSizeBytes,
  maxFiles,
  onAnalyzeSnapshot,
  progress,
  analyzing,
}) => {
  const [tab, setTab] = useState<'github' | 'zip' | 'local' | 'sample'>('github');
  const [repoUrl, setRepoUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [statusPct, setStatusPct] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [rateInfo, setRateInfo] = useState<GitHubRateInfo | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const zipInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const isLoading = busy || analyzing;

  const handleGitHubImport = async (overrideUrl?: string) => {
    const target = (overrideUrl ?? repoUrl).trim();
    if (!target) {
      setError('Enter a public GitHub URL or owner/repo shorthand (e.g. vercel/swr).');
      return;
    }
    setError(null);
    setBusy(true);
    setStatusPct(4);
    setStatusMsg('Validating GitHub URL...');
    try {
      const { snapshot, rateInfo: rate } = await importGitHubRepository(target, {
        token: githubToken || undefined,
        maxFileSizeBytes,
        maxFiles,
        onProgress: (pct, msg) => {
          setStatusPct(pct);
          setStatusMsg(msg);
        },
      });
      setRateInfo(rate);
      await onAnalyzeSnapshot(snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'GitHub import failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleZipFile = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.zip')) {
      setError('Please select a .zip archive.');
      return;
    }
    setError(null);
    setBusy(true);
    setStatusPct(8);
    setStatusMsg(`Extracting ${file.name}...`);
    try {
      const snapshot = await importZipArchive(file, {
        maxFileSizeBytes,
        maxFiles,
        onProgress: (pct, msg) => {
          setStatusPct(pct);
          setStatusMsg(msg);
        },
      });
      await onAnalyzeSnapshot(snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ZIP import failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleLocalSelection = async (list: FileList | null) => {
    if (!list || list.length === 0) return;
    setError(null);
    setBusy(true);
    setStatusPct(8);
    setStatusMsg(`Reading ${list.length} local files...`);
    try {
      const snapshot = await importLocalFiles(list, {
        maxFileSizeBytes,
        maxFiles,
        onProgress: (pct, msg) => {
          setStatusPct(pct);
          setStatusMsg(msg);
        },
      });
      await onAnalyzeSnapshot(snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Local import failed.');
    } finally {
      setBusy(false);
    }
  };

  const activePct = analyzing && progress ? progress.percent : statusPct;
  const activeMsg = analyzing && progress ? progress.message : statusMsg;

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6 lg:p-8 animate-atlas-in">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">New Codebase Analysis</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Import a public GitHub repository, upload a ZIP archive, select local project files, or explore a built-in sample. All parsing runs locally in a Web Worker.
        </p>
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-2 rounded-xl border border-border/80 bg-surface-elevated/60 p-1.5 sm:grid-cols-4">
        {[
          { id: 'github', label: 'GitHub URL', icon: GitHubIcon },
          { id: 'zip', label: 'Upload ZIP', icon: Upload },
          { id: 'local', label: 'Local Files', icon: FolderOpen },
          { id: 'sample', label: 'Sample Repos', icon: Play },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => {
                setTab(item.id as typeof tab);
                setError(null);
              }}
              className={cn(
                'flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-all',
                tab === item.id
                  ? 'bg-surface text-foreground shadow-sm ring-1 ring-primary/35'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Icon className={cn('h-3.5 w-3.5', tab === item.id && 'text-primary')} />
              {item.label}
            </button>
          );
        })}
      </div>

      <Card className="p-6">
        {tab === 'github' && (
          <div className="space-y-4">
            <div>
              <label htmlFor="github-url-input" className="text-xs font-semibold text-foreground">
                Public GitHub Repository URL or owner/repo
              </label>
              <div className="mt-2 flex flex-col gap-2.5 sm:flex-row">
                <Input
                  id="github-url-input"
                  placeholder="https://github.com/vercel/swr or owner/repo"
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !isLoading) handleGitHubImport();
                  }}
                  disabled={isLoading}
                />
                <Button
                  size="md"
                  onClick={() => handleGitHubImport()}
                  disabled={isLoading}
                  className="sm:px-6"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Analyzing...
                    </>
                  ) : (
                    <>Analyze Repo</>
                  )}
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground">Try public repos:</span>
              {QUICK_GITHUB_EXAMPLES.map((slug) => (
                <button
                  key={slug}
                  disabled={isLoading}
                  onClick={() => {
                    setRepoUrl(`https://github.com/${slug}`);
                    handleGitHubImport(`https://github.com/${slug}`);
                  }}
                  className="rounded-md border border-border bg-surface-elevated px-2 py-1 font-mono text-[11px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground disabled:opacity-50"
                >
                  {slug}
                </button>
              ))}
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border border-border/70 bg-surface-elevated/45 p-3 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              <div className="space-y-1">
                <p>
                  RepoAtlas fetches repository trees via the public GitHub API and reads raw source files directly in your browser. Unauthenticated GitHub API requests are limited to 60/hour by GitHub; add an optional read-only token in Settings if you hit limits.
                </p>
                {rateInfo && rateInfo.remaining !== null && (
                  <p className="font-mono text-[11px] text-foreground">
                    GitHub API quota remaining: {rateInfo.remaining} / {rateInfo.limit}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'zip' && (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const file = e.dataTransfer.files?.[0];
              if (file) handleZipFile(file);
            }}
            className={cn(
              'flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-14 text-center transition-all',
              dragActive ? 'border-primary bg-primary/10' : 'border-border bg-surface-elevated/35',
            )}
          >
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/12 text-primary">
              <Upload className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-semibold text-foreground">Drop a repository .zip archive here</h3>
            <p className="mt-1 max-w-md text-xs text-muted-foreground">
              Parsed 100% locally via JSZip. Automatically skips <code className="font-mono">node_modules</code>, <code className="font-mono">.git</code>, lockfiles, build outputs, and binaries.
            </p>
            <input
              ref={zipInputRef}
              type="file"
              accept=".zip,application/zip"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleZipFile(f);
                e.target.value = '';
              }}
            />
            <Button
              variant="secondary"
              className="mt-4"
              disabled={isLoading}
              onClick={() => zipInputRef.current?.click()}
            >
              Choose ZIP File
            </Button>
          </div>
        )}

        {tab === 'local' && (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface-elevated/35 px-6 py-12 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-accent/12 text-accent">
              <FolderOpen className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-semibold text-foreground">Import local project folder or files</h3>
            <p className="mt-1 max-w-md text-xs text-muted-foreground">
              Files are read using the browser File API and analyzed in memory. Nothing leaves your machine.
            </p>
            <input
              ref={folderInputRef}
              type="file"
              multiple
              webkitdirectory=""
              className="hidden"
              onChange={(e) => {
                handleLocalSelection(e.target.files);
                e.target.value = '';
              }}
            />
            <div className="mt-4 flex flex-wrap justify-center gap-2.5">
              <Button disabled={isLoading} onClick={() => folderInputRef.current?.click()}>
                Select Project Folder
              </Button>
              <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-border bg-surface-elevated px-3.5 text-sm font-medium text-foreground hover:bg-surface-hover">
                Pick Individual Files
                <input
                  type="file"
                  multiple
                  accept=".ts,.tsx,.js,.jsx,.mjs,.cjs,.py,.json,.css,.html,.md"
                  className="hidden"
                  onChange={(e) => {
                    handleLocalSelection(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>
        )}

        {tab === 'sample' && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {SAMPLE_REPOS.map((s) => (
              <div
                key={s.id}
                className="flex flex-col justify-between rounded-xl border border-border/80 bg-surface-elevated/45 p-4"
              >
                <div>
                  <h3 className="text-sm font-semibold text-foreground">{s.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{s.subtitle}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {s.stack.map((tech) => (
                      <Badge key={tech}>{tech}</Badge>
                    ))}
                  </div>
                </div>
                <Button
                  size="sm"
                  className="mt-4 w-full"
                  disabled={isLoading}
                  onClick={() => onAnalyzeSnapshot(s.snapshot())}
                >
                  <Play className="h-3.5 w-3.5" />
                  Analyze {s.title}
                </Button>
              </div>
            ))}
          </div>
        )}

        {/* Progress Bar */}
        {isLoading && (
          <div className="mt-5 rounded-xl border border-primary/30 bg-primary/8 p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 font-medium text-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                {activeMsg || 'Analyzing repository...'}
              </span>
              <span className="font-mono font-semibold text-primary tabular-nums">{activePct}%</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-elevated">
              <div
                className="h-full rounded-full bg-gradient-to-r from-primary to-accent transition-all duration-200"
                style={{ width: `${Math.max(4, activePct)}%` }}
              />
            </div>
            {progress?.detail && (
              <p className="mt-1.5 truncate font-mono text-[10px] text-muted-foreground">
                {progress.detail}
              </p>
            )}
          </div>
        )}

        {/* Error Box */}
        {error && (
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/10 p-3.5 text-xs text-destructive">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </Card>

      {/* Supported Languages & Privacy */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card className="p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <span>Supported Languages</span>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {['TypeScript', 'TSX', 'JavaScript', 'JSX', 'Python', 'JSON', 'CSS', 'HTML'].map((lang) => (
              <Badge key={lang}>{lang}</Badge>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            JS/TS/JSX/TSX use the TypeScript Compiler AST API. Python uses an indentation-aware structural parser.
          </p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
            <ShieldCheck className="h-4 w-4 text-primary" />
            <span>Local-First Security</span>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
            Imported code is <strong className="text-foreground">never executed</strong> and <strong className="text-foreground">never uploaded</strong> to any RepoAtlas server. Analysis runs entirely inside your browser with explicit limits ({maxFiles} files, {Math.round(maxFileSizeBytes / 1024)} KB/file).
          </p>
        </Card>
      </div>
    </div>
  );
};
