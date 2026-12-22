import React, { useMemo, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  BackgroundVariant,
  MarkerType,
  type Edge,
  type Node,
} from '@xyflow/react';
import { Webhook, Play, Info, FileCode2 } from 'lucide-react';
import type { AnalysisResult, NavRoute } from '../types/atlas';
import { ATLAS_NODE_TYPES } from '../components/graphs/AtlasNodes';
import { layoutWithDagre } from '../components/graphs/layoutHelper';
import { Badge, Button, Card, EmptyState } from '../components/ui/primitives';
import { cn } from '../lib/utils';

interface ApiExplorerViewProps {
  result: AnalysisResult | null;
  theme: 'dark' | 'light';
  onOpenFile: (path: string, line?: number) => void;
  onNavigate: (route: NavRoute) => void;
  onLoadSample: () => void;
}

const METHOD_BADGE: Record<string, string> = {
  GET: 'text-sky-400 bg-sky-500/12 border-sky-500/30',
  POST: 'text-emerald-400 bg-emerald-500/12 border-emerald-500/30',
  PUT: 'text-amber-400 bg-amber-500/12 border-amber-500/30',
  PATCH: 'text-violet-400 bg-violet-500/12 border-violet-500/30',
  DELETE: 'text-rose-400 bg-rose-500/12 border-rose-500/30',
  ALL: 'text-slate-300 bg-slate-500/15 border-slate-500/30',
};

export const ApiExplorerView: React.FC<ApiExplorerViewProps> = ({
  result,
  theme,
  onOpenFile,
  onNavigate,
  onLoadSample,
}) => {
  const [methodFilter, setMethodFilter] = useState<string>('ALL_FILTER');
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');

  const filtered = useMemo(() => {
    if (!result) return [];
    if (methodFilter === 'ALL_FILTER') return result.apiEndpoints;
    return result.apiEndpoints.filter((ep) => ep.method === methodFilter);
  }, [result, methodFilter]);

  const { nodes, edges } = useMemo(() => {
    if (!result || filtered.length === 0) return { nodes: [] as Node[], edges: [] as Edge[] };
    const n: Node[] = [];
    const e: Edge[] = [];
    const seenFiles = new Set<string>();

    filtered.slice(0, 28).forEach((ep) => {
      const apiId = `api:${ep.id}`;
      n.push({
        id: apiId,
        type: 'atlasApi',
        position: { x: 0, y: 0 },
        data: {
          method: ep.method,
          path: ep.path,
          handler: ep.handler,
          framework: ep.framework,
        },
      });

      const fileNodeId = `file:${ep.filePath}`;
      if (!seenFiles.has(fileNodeId)) {
        seenFiles.add(fileNodeId);
        const f = result.files.find((x) => x.path === ep.filePath);
        if (f) {
          n.push({
            id: fileNodeId,
            type: 'atlasModule',
            position: { x: 0, y: 0 },
            data: {
              label: f.name,
              path: f.path,
              directory: f.directory,
              layer: f.layer,
              confidence: f.layerConfidence,
              lines: f.lines,
              symbols: f.symbols.length,
              fanIn: result.metrics[f.path]?.fanIn ?? 0,
              fanOut: result.metrics[f.path]?.fanOut ?? 0,
            },
          });
        }
      }

      e.push({
        id: `edge:${ep.id}`,
        source: fileNodeId,
        target: apiId,
        style: { stroke: '#A78BFA', strokeWidth: 1.5 },
        markerEnd: { type: MarkerType.ArrowClosed, color: '#A78BFA', width: 12, height: 12 },
      });

      // Connect route file to controller/service it imports
      const imports = result.edges
        .filter((ed) => ed.targetType === 'internal' && ed.source === ep.filePath)
        .slice(0, 2);
      for (const imp of imports) {
        const tgtId = `dep:${imp.target}`;
        if (!seenFiles.has(tgtId)) {
          seenFiles.add(tgtId);
          const f = result.files.find((x) => x.path === imp.target);
          if (f) {
            n.push({
              id: tgtId,
              type: 'atlasModule',
              position: { x: 0, y: 0 },
              data: {
                label: f.name,
                path: f.path,
                directory: f.directory,
                layer: f.layer,
                confidence: f.layerConfidence,
                lines: f.lines,
                symbols: f.symbols.length,
                fanIn: result.metrics[f.path]?.fanIn ?? 0,
                fanOut: result.metrics[f.path]?.fanOut ?? 0,
              },
            });
          }
        }
        e.push({
          id: `link:${ep.id}:${imp.target}`,
          source: apiId,
          target: tgtId,
          style: { stroke: '#38BDF8', strokeWidth: 1.25, strokeDasharray: '4 3' },
          markerEnd: { type: MarkerType.ArrowClosed, color: '#38BDF8', width: 12, height: 12 },
        });
      }
    });

    return { nodes: layoutWithDagre(n, e, 'LR'), edges: e };
  }, [result, filtered]);

  if (!result) {
    return (
      <div className="p-6 lg:p-10">
        <EmptyState
          icon={<Webhook className="h-6 w-6" />}
          title="No repository loaded"
          description="Analyze a backend or full-stack codebase to automatically map Express, Fastify, Hono, Next.js, FastAPI, Flask, and Django endpoints."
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

  return (
    <div className="mx-auto flex h-full max-w-7xl flex-col gap-5 overflow-hidden p-4 sm:p-6 lg:p-8 animate-atlas-in">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">API Explorer</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {result.apiEndpoints.length} endpoint{result.apiEndpoints.length === 1 ? '' : 's'} detected in <span className="text-foreground font-medium">{result.projectName}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-border bg-surface-elevated p-0.5">
            {(['list', 'map'] as const).map((m) => (
              <button
                key={m}
                onClick={() => setViewMode(m)}
                className={cn(
                  'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                  viewMode === m ? 'bg-surface text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {m === 'list' ? 'Endpoints Table' : 'Visual API Map'}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-border/80 bg-surface-elevated/50 px-4 py-2.5 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        <span>
          Static endpoint detection supports common <strong className="text-foreground">Express, Fastify, Hono, Next.js App/Pages API, FastAPI, Flask, and Django</strong> source patterns. Dynamically mounted routes or custom wrappers may not appear.
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {['ALL_FILTER', 'GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'ALL'].map((m) => {
          const count =
            m === 'ALL_FILTER'
              ? result.apiEndpoints.length
              : result.apiEndpoints.filter((ep) => ep.method === m).length;
          if (m !== 'ALL_FILTER' && count === 0) return null;
          return (
            <button
              key={m}
              onClick={() => setMethodFilter(m)}
              className={cn(
                'rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors',
                methodFilter === m
                  ? 'border-primary/50 bg-primary/15 text-foreground'
                  : 'border-border bg-surface text-muted-foreground hover:text-foreground',
              )}
            >
              {m === 'ALL_FILTER' ? 'All Methods' : m} ({count})
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Webhook className="h-6 w-6" />}
          title="No supported API routes detected"
          description="This repository may be a library, CLI, or frontend-only app, or it uses a routing pattern not yet covered by static detection."
        />
      ) : viewMode === 'map' ? (
        <div className="min-h-[420px] flex-1 overflow-hidden rounded-2xl border border-border bg-surface">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={ATLAS_NODE_TYPES}
            fitView
            fitViewOptions={{ padding: 0.22 }}
            proOptions={{ hideAttribution: true }}
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={22}
              size={1.1}
              color={theme === 'dark' ? '#1E293B' : '#CBD5E1'}
            />
            <Controls position="bottom-left" showInteractive={false} />
          </ReactFlow>
        </div>
      ) : (
        <Card className="flex-1 overflow-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="sticky top-0 border-b border-border bg-surface-elevated/95 text-[11px] uppercase tracking-wider text-muted-foreground backdrop-blur-sm">
              <tr>
                <th className="px-4 py-3 font-semibold">Method</th>
                <th className="px-4 py-3 font-semibold">Endpoint Path</th>
                <th className="px-4 py-3 font-semibold">Handler / Controller</th>
                <th className="px-4 py-3 font-semibold">Middleware</th>
                <th className="px-4 py-3 font-semibold">Framework</th>
                <th className="px-4 py-3 font-semibold">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {filtered.map((ep) => (
                <tr key={ep.id} className="hover:bg-surface-hover/50 transition-colors">
                  <td className="px-4 py-3">
                    <span
                      className={cn(
                        'inline-flex rounded border px-2 py-0.5 font-mono text-[10.5px] font-bold',
                        METHOD_BADGE[ep.method] ?? METHOD_BADGE.ALL,
                      )}
                    >
                      {ep.method}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold text-foreground">{ep.path}</td>
                  <td className="px-4 py-3 font-mono text-muted-foreground">{ep.handler}</td>
                  <td className="px-4 py-3">
                    {ep.middleware.length === 0 ? (
                      <span className="text-muted-foreground/60">—</span>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {ep.middleware.map((mw) => (
                          <Badge key={mw} className="font-mono text-[10px]">{mw}</Badge>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge className="capitalize">{ep.framework}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => onOpenFile(ep.filePath, ep.line)}
                      className="inline-flex items-center gap-1.5 font-mono text-[11px] text-accent hover:underline"
                    >
                      <FileCode2 className="h-3.5 w-3.5 shrink-0" />
                      {ep.filePath}:{ep.line}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
};
