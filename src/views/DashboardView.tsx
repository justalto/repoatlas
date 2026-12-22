import React from 'react';
import {
  ArrowRight,
  Clock,
  FolderGit2,
  GitFork,
  Layers,
  Network,
  Play,
  PlusCircle,
  Star,
  Upload,
  FileCode2,
  Bookmark,
  Activity,
} from 'lucide-react';
import type {
  ActivityEntry,
  AnalysisResult,
  NavRoute,
  SavedProjectMeta,
} from '../types/atlas';
import { Badge, Button, Card } from '../components/ui/primitives';
import { formatNumber, formatRelativeTime, LANGUAGE_COLORS, LANGUAGE_LABELS } from '../lib/utils';
import { SAMPLE_REPOS } from '../data/samples/sampleRepos';
import { GITHUB_REPO_URL } from '../components/layout/Sidebar';

interface DashboardViewProps {
  activeResult: AnalysisResult | null;
  savedProjects: SavedProjectMeta[];
  activities: ActivityEntry[];
  onNavigate: (route: NavRoute) => void;
  onLoadProject: (id: string) => void;
  onLoadSample: (sampleId: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  activeResult,
  savedProjects,
  activities,
  onNavigate,
  onLoadProject,
  onLoadSample,
}) => {
  // Real metrics derived strictly from IndexedDB saved projects + active analysis
  const totalRepos = savedProjects.length || (activeResult ? 1 : 0);
  const totalFiles = savedProjects.length
    ? savedProjects.reduce((acc, p) => acc + p.totalFiles, 0)
    : activeResult?.summary.totalFiles ?? 0;
  const totalDependencies = savedProjects.length
    ? savedProjects.reduce((acc, p) => acc + p.totalEdges, 0)
    : activeResult?.summary.totalInternalEdges ?? 0;
  const savedCount = savedProjects.length;

  const stats = [
    {
      label: 'Analyzed Repositories',
      value: formatNumber(totalRepos),
      hint: totalRepos === 0 ? 'Import a repo to begin' : 'Stored locally in IndexedDB',
      icon: FolderGit2,
      color: 'text-primary',
      bg: 'bg-primary/12',
    },
    {
      label: 'Files Analyzed',
      value: formatNumber(totalFiles),
      hint: activeResult ? `Active: ${activeResult.summary.totalFiles} files` : 'Parsed via local AST',
      icon: FileCode2,
      color: 'text-accent',
      bg: 'bg-accent/12',
    },
    {
      label: 'Detected Dependencies',
      value: formatNumber(totalDependencies),
      hint: activeResult ? `${activeResult.summary.totalExternalDeps} external pkgs in active` : 'Internal import edges',
      icon: GitFork,
      color: 'text-emerald-400',
      bg: 'bg-emerald-500/12',
    },
    {
      label: 'Saved Projects',
      value: formatNumber(savedCount),
      hint: 'Private · never uploaded',
      icon: Bookmark,
      color: 'text-amber-400',
      bg: 'bg-amber-500/12',
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8 animate-atlas-in">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-border/80 bg-surface/90 p-6 sm:p-8 shadow-panel">
        <div
          className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-primary/15 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-accent/10 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-md border border-primary/25 bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
              <Layers className="h-3.5 w-3.5" />
              <span>Browser-Local Static Analysis · Zero API Key Required</span>
            </div>
            <h1 className="mt-4 text-2xl font-bold tracking-tight text-foreground sm:text-4xl">
              Understand Any Codebase. Visually.
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Stop reading hundreds of files. Start understanding the entire codebase visually — interactive
              architecture maps, dependency graphs, API routes, and evidence-backed insights running directly in your browser.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Button size="lg" onClick={() => onNavigate('new-analysis')}>
                <PlusCircle className="h-4 w-4" />
                Analyze GitHub Repository
              </Button>
              <Button variant="secondary" size="lg" onClick={() => onNavigate('new-analysis')}>
                <Upload className="h-4 w-4" />
                Upload ZIP Archive
              </Button>
              <Button
                variant="outline"
                size="lg"
                onClick={() => onLoadSample(SAMPLE_REPOS[0].id)}
              >
                <Play className="h-4 w-4 text-accent" />
                Explore Sample Repo
              </Button>
            </div>
          </div>

          {activeResult && (
            <div className="w-full max-w-sm rounded-xl border border-border/80 bg-surface-elevated/75 p-4 backdrop-blur-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Active Workspace
                </span>
                <Badge className="border-primary/30 text-primary">{activeResult.source}</Badge>
              </div>
              <div className="mt-1.5 truncate text-base font-semibold text-foreground">
                {activeResult.projectName}
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg border border-border/70 bg-surface/80 p-2">
                  <div className="text-sm font-bold text-foreground tabular-nums">
                    {activeResult.summary.totalFiles}
                  </div>
                  <div className="text-[10px] text-muted-foreground">Files</div>
                </div>
                <div className="rounded-lg border border-border/70 bg-surface/80 p-2">
                  <div className="text-sm font-bold text-foreground tabular-nums">
                    {activeResult.summary.totalInternalEdges}
                  </div>
                  <div className="text-[10px] text-muted-foreground">Edges</div>
                </div>
                <div className="rounded-lg border border-border/70 bg-surface/80 p-2">
                  <div className="text-sm font-bold text-foreground tabular-nums">
                    {activeResult.summary.totalApiEndpoints}
                  </div>
                  <div className="text-[10px] text-muted-foreground">Routes</div>
                </div>
              </div>
              <div className="mt-3 flex gap-2">
                <Button size="sm" className="flex-1" onClick={() => onNavigate('architecture')}>
                  <Network className="h-3.5 w-3.5" />
                  Open Architecture
                </Button>
                <Button size="sm" variant="secondary" onClick={() => onNavigate('insights')}>
                  Insights
                </Button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Real Stats Grid */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.label} className="p-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">{s.label}</p>
                  <p className="mt-1.5 text-2xl font-bold tracking-tight text-foreground tabular-nums">
                    {s.value}
                  </p>
                </div>
                <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${s.bg}`}>
                  <Icon className={`h-4 w-4 ${s.color}`} />
                </div>
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">{s.hint}</p>
            </Card>
          );
        })}
      </section>

      {/* Active Language Distribution + Quick Actions */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Recent Analyses</h2>
              <p className="text-xs text-muted-foreground">
                Real snapshots persisted locally in your browser via IndexedDB
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('saved')}>
              Manage all <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>

          <div className="mt-4 space-y-2.5">
            {savedProjects.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border/80 bg-surface-elevated/40 p-6 text-center">
                <p className="text-sm text-muted-foreground">
                  No saved analyses yet. Analyze a GitHub repository, upload a ZIP, or load a sample below.
                </p>
              </div>
            ) : (
              savedProjects.slice(0, 5).map((p) => (
                <button
                  key={p.id}
                  onClick={() => onLoadProject(p.id)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-border/70 bg-surface-elevated/50 px-4 py-3 text-left transition-colors hover:border-primary/40 hover:bg-surface-hover/70"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary">
                      <FolderGit2 className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-foreground">{p.name}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                        <span>{p.totalFiles} files</span>
                        <span>·</span>
                        <span>{p.totalEdges} edges</span>
                        <span>·</span>
                        <span>{p.totalSymbols} symbols</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge>{p.source}</Badge>
                    <span className="hidden text-[11px] text-muted-foreground sm:inline">
                      {formatRelativeTime(p.analyzedAt)}
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>

          {activeResult && activeResult.summary.languageStats.length > 0 && (
            <div className="mt-5 border-t border-border/70 pt-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground">
                  Language mix — {activeResult.projectName}
                </span>
                <span className="text-muted-foreground">
                  Analyzed in {activeResult.summary.durationMs}ms
                </span>
              </div>
              <div className="mt-2.5 flex h-2.5 overflow-hidden rounded-full bg-surface-elevated">
                {activeResult.summary.languageStats.map((stat) => (
                  <div
                    key={stat.language}
                    style={{
                      width: `${Math.max(stat.share, 2)}%`,
                      backgroundColor: LANGUAGE_COLORS[stat.language],
                    }}
                    title={`${LANGUAGE_LABELS[stat.language]}: ${stat.files} files (${stat.share}%)`}
                  />
                ))}
              </div>
              <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5">
                {activeResult.summary.languageStats.slice(0, 6).map((stat) => (
                  <span key={stat.language} className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: LANGUAGE_COLORS[stat.language] }}
                    />
                    <span className="text-foreground font-medium">{LANGUAGE_LABELS[stat.language]}</span>
                    <span className="tabular-nums">{stat.share}%</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </Card>

        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="text-sm font-semibold text-foreground">Sample Repositories</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Parsed live with the same AST engine — zero mock metrics
            </p>
            <div className="mt-3.5 space-y-2.5">
              {SAMPLE_REPOS.map((sample) => (
                <div
                  key={sample.id}
                  className="rounded-xl border border-border/70 bg-surface-elevated/50 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">{sample.title}</span>
                    <Button size="sm" variant="secondary" onClick={() => onLoadSample(sample.id)}>
                      Open
                    </Button>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                    {sample.subtitle}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {sample.stack.map((tech) => (
                      <Badge key={tech} className="text-[10px] py-0">
                        {tech}
                      </Badge>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-accent" />
              <h2 className="text-sm font-semibold text-foreground">Recent Activity</h2>
            </div>
            <div className="mt-3 space-y-2.5">
              {activities.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Activity appears here as you analyze, save, or export projects.
                </p>
              ) : (
                activities.slice(0, 6).map((act) => (
                  <div key={act.id} className="flex items-start gap-2.5 text-xs">
                    <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                      <p className="text-foreground/90 leading-snug">{act.message}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {formatRelativeTime(act.timestamp)}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* Unobtrusive star callout */}
      <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-border/70 bg-surface/60 px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center">
        <span>
          If RepoAtlas helps you understand your codebase, consider starring the repository on GitHub.
        </span>
        <a
          href={GITHUB_REPO_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex shrink-0 items-center gap-1.5 font-medium text-foreground hover:text-primary transition-colors"
        >
          <Star className="h-3.5 w-3.5 text-amber-400" />
          Star on GitHub
        </a>
      </div>
    </div>
  );
};
