import React, { useMemo } from 'react';
import {
  AlertTriangle,
  FileCode2,
  Info,
  Lightbulb,
  Play,
  ArrowUpRight,
  GitFork,
  Layers,
} from 'lucide-react';
import type { AnalysisResult, InsightSeverity, NavRoute } from '../types/atlas';
import { Badge, Button, Card, EmptyState } from '../components/ui/primitives';
import { LANGUAGE_COLORS, LANGUAGE_LABELS, formatBytes } from '../lib/utils';

interface CodeInsightsViewProps {
  result: AnalysisResult | null;
  onOpenFile: (path: string) => void;
  onJumpToArchitecture: (path: string) => void;
  onNavigate: (route: NavRoute) => void;
  onLoadSample: () => void;
}

const SEVERITY_STYLE: Record<InsightSeverity, { badge: string; icon: React.ComponentType<{ className?: string }> }> = {
  attention: { badge: 'border-amber-500/40 bg-amber-500/12 text-amber-400', icon: AlertTriangle },
  notice: { badge: 'border-sky-500/35 bg-sky-500/10 text-sky-400', icon: Lightbulb },
  info: { badge: 'border-border bg-surface-elevated text-muted-foreground', icon: Info },
};

export const CodeInsightsView: React.FC<CodeInsightsViewProps> = ({
  result,
  onOpenFile,
  onJumpToArchitecture,
  onNavigate,
  onLoadSample,
}) => {
  const largestFiles = useMemo(() => {
    if (!result) return [];
    return [...result.files].sort((a, b) => b.lines - a.lines).slice(0, 6);
  }, [result]);

  const connectedModules = useMemo(() => {
    if (!result) return [];
    return Object.values(result.metrics)
      .sort((a, b) => b.fanIn + b.fanOut - (a.fanIn + a.fanOut))
      .slice(0, 6);
  }, [result]);

  if (!result) {
    return (
      <div className="p-6 lg:p-10">
        <EmptyState
          icon={<Lightbulb className="h-6 w-6" />}
          title="No insights yet"
          description="Analyze a codebase to generate factual structural observations backed by real AST and dependency graph metrics."
          action={
            <>
              <Button onClick={onLoadSample}>
                <Play className="h-4 w-4" /> Explore Sample Repo
              </Button>
              <Button variant="secondary" onClick={() => onNavigate('new-analysis')}>
                Import Repository
              </Button>
            </>
          }
        />
      </div>
    );
  }

  const maxLines = Math.max(1, ...largestFiles.map((f) => f.lines));
  const maxLinks = Math.max(1, ...connectedModules.map((m) => m.fanIn + m.fanOut));

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8 animate-atlas-in">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Code Insights</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Evidence-backed architectural observations for <span className="font-medium text-foreground">{result.projectName}</span>. Heuristic items are flagged as candidates rather than confirmed bugs.
        </p>
      </div>

      {/* Insight Summary Pills */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="p-4">
          <div className="text-xs text-muted-foreground">Cycle Candidates</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-amber-400">
            {result.summary.circularCandidateCount}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-muted-foreground">Isolated Modules</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-sky-400">
            {result.summary.orphanCount}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-muted-foreground">Entry Points</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-emerald-400">
            {result.summary.entryPointCount}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-muted-foreground">External Packages</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-primary">
            {result.summary.totalExternalDeps}
          </div>
        </Card>
      </div>

      {/* Insights Feed */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {result.insights.map((ins) => {
          const style = SEVERITY_STYLE[ins.severity];
          const Icon = style.icon;
          return (
            <Card key={ins.id} className="flex flex-col p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${style.badge}`}>
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-foreground">{ins.title}</h2>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{ins.description}</p>
                  </div>
                </div>
                {ins.metricValue && (
                  <Badge className="shrink-0 font-mono text-foreground">{ins.metricValue}</Badge>
                )}
              </div>

              <div className="mt-3 rounded-lg border border-border/70 bg-surface-elevated/55 px-3 py-2 font-mono text-[10.5px] text-muted-foreground break-words">
                {ins.evidence}
              </div>

              {ins.relatedPaths.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {ins.relatedPaths.slice(0, 4).map((p) => (
                    <button
                      key={p}
                      onClick={() => onOpenFile(p)}
                      className="inline-flex items-center gap-1 rounded-md border border-border bg-surface-elevated/70 px-2 py-1 font-mono text-[10.5px] text-accent hover:border-primary/40"
                    >
                      <FileCode2 className="h-3 w-3" />
                      {p.split('/').pop()}
                    </button>
                  ))}
                  <button
                    onClick={() => onJumpToArchitecture(ins.relatedPaths[0])}
                    className="inline-flex items-center gap-1 rounded-md border border-primary/30 bg-primary/10 px-2 py-1 text-[10.5px] font-medium text-primary hover:bg-primary/20"
                  >
                    Map <ArrowUpRight className="h-3 w-3" />
                  </button>
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {/* Quantitative Breakdowns */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <FileCode2 className="h-4 w-4 text-accent" />
            <span>Largest Files</span>
          </div>
          <div className="mt-4 space-y-3">
            {largestFiles.map((f) => (
              <button
                key={f.path}
                onClick={() => onOpenFile(f.path)}
                className="block w-full text-left group"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="truncate font-mono text-foreground group-hover:text-accent">{f.path}</span>
                  <span className="ml-2 shrink-0 font-mono text-muted-foreground tabular-nums">
                    {f.lines}L · {formatBytes(f.size)}
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-elevated">
                  <div
                    className="h-full rounded-full bg-accent/80"
                    style={{ width: `${Math.max(4, Math.round((f.lines / maxLines) * 100))}%` }}
                  />
                </div>
              </button>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <GitFork className="h-4 w-4 text-primary" />
            <span>Most Connected Modules</span>
          </div>
          <div className="mt-4 space-y-3">
            {connectedModules.map((m) => {
              const total = m.fanIn + m.fanOut;
              return (
                <button
                  key={m.path}
                  onClick={() => onJumpToArchitecture(m.path)}
                  className="block w-full text-left group"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate font-mono text-foreground group-hover:text-primary">{m.path}</span>
                    <span className="ml-2 shrink-0 font-mono text-muted-foreground tabular-nums">
                      ↓{m.fanIn} ↑{m.fanOut}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-elevated">
                    <div
                      className="h-full rounded-full bg-primary/85"
                      style={{ width: `${Math.max(4, Math.round((total / maxLinks) * 100))}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Layers className="h-4 w-4 text-emerald-400" />
            <span>File Type Distribution</span>
          </div>
          <div className="mt-4 space-y-3">
            {result.summary.languageStats.map((stat) => (
              <div key={stat.language}>
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 font-medium text-foreground">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: LANGUAGE_COLORS[stat.language] }}
                    />
                    {LANGUAGE_LABELS[stat.language]}
                  </span>
                  <span className="font-mono text-muted-foreground tabular-nums">
                    {stat.files} files ({stat.share}%)
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-elevated">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.max(3, stat.share)}%`,
                      backgroundColor: LANGUAGE_COLORS[stat.language],
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};
