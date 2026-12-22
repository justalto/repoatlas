import React, { useEffect, useMemo, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  BackgroundVariant,
  useNodesState,
  useEdgesState,
  MarkerType,
  type Edge,
  type Node,
} from '@xyflow/react';
import { GitFork, Play, AlertTriangle, Package } from 'lucide-react';
import type { AnalysisResult, NavRoute } from '../types/atlas';
import { ATLAS_NODE_TYPES } from '../components/graphs/AtlasNodes';
import { layoutWithDagre } from '../components/graphs/layoutHelper';
import { computeSubgraphByDepth } from '../core/analysis/dependencyEngine';
import { Badge, Button, EmptyState } from '../components/ui/primitives';
import { LAYER_META } from '../lib/utils';

interface DependencyGraphViewProps {
  result: AnalysisResult | null;
  theme: 'dark' | 'light';
  onSelectFile: (path: string) => void;
  onNavigate: (route: NavRoute) => void;
  onLoadSample: () => void;
}

export const DependencyGraphView: React.FC<DependencyGraphViewProps> = ({
  result,
  theme,
  onSelectFile,
  onNavigate,
  onLoadSample,
}) => {
  const [focusNode, setFocusNode] = useState<string>('all');
  const [depth, setDepth] = useState<number>(2);
  const [direction, setDirection] = useState<'both' | 'outgoing' | 'incoming'>('both');
  const [showExternal, setShowExternal] = useState(true);
  const [cyclesOnly, setCyclesOnly] = useState(false);

  useEffect(() => {
    setFocusNode('all');
  }, [result?.projectId]);

  const { rawNodes, rawEdges, directCount, transitiveCount } = useMemo(() => {
    if (!result) {
      return { rawNodes: [] as Node[], rawEdges: [] as Edge[], directCount: 0, transitiveCount: 0 };
    }

    const fileMap = new Map(result.files.map((f) => [f.path, f]));
    let nodeDepths = new Map<string, number>();
    let activeInternalEdges = result.edges.filter((e) => e.targetType === 'internal');

    if (cyclesOnly) {
      activeInternalEdges = activeInternalEdges.filter((e) => e.isCircular);
      const cyclePaths = new Set<string>();
      activeInternalEdges.forEach((e) => {
        cyclePaths.add(e.source);
        cyclePaths.add(e.target);
      });
      cyclePaths.forEach((p) => nodeDepths.set(p, 1));
    } else if (focusNode !== 'all' && fileMap.has(focusNode)) {
      const sub = computeSubgraphByDepth(focusNode, result.edges, depth, direction);
      nodeDepths = sub.nodeDepths;
      activeInternalEdges = sub.edges;
    } else {
      result.files
        .filter((f) => f.language !== 'markdown')
        .slice(0, 60)
        .forEach((f) => nodeDepths.set(f.path, 1));
    }

    let direct = 0;
    let transitive = 0;
    const nodes: Node[] = [];

    for (const [path, d] of nodeDepths.entries()) {
      const f = fileMap.get(path);
      if (!f) continue;
      const m = result.metrics[path];
      if (focusNode !== 'all' && d === 1) direct++;
      if (focusNode !== 'all' && d > 1) transitive++;

      nodes.push({
        id: path,
        type: 'atlasModule',
        position: { x: 0, y: 0 },
        selected: focusNode === path,
        data: {
          label: f.name,
          path: f.path,
          directory: f.directory,
          layer: f.layer,
          confidence: f.layerConfidence,
          lines: f.lines,
          symbols: f.symbols.length,
          fanIn: m?.fanIn ?? 0,
          fanOut: m?.fanOut ?? 0,
          inCycle: m?.inCycle,
          depthBadge:
            focusNode === 'all'
              ? undefined
              : d === 0
                ? 'FOCUS'
                : d === 1
                  ? 'DIRECT'
                  : `HOP ${d}`,
        },
      });
    }

    const edges: Edge[] = activeInternalEdges
      .filter((e) => nodeDepths.has(e.source) && nodeDepths.has(e.target))
      .map((e) => {
        const isDirect = focusNode !== 'all' && (e.source === focusNode || e.target === focusNode);
        const stroke = e.isCircular
          ? '#F59E0B'
          : isDirect
            ? '#38BDF8'
            : focusNode !== 'all'
              ? '#8B5CF6'
              : theme === 'dark'
                ? '#475569'
                : '#94A3B8';
        return {
          id: e.id,
          source: e.source,
          target: e.target,
          animated: Boolean(e.isCircular || isDirect),
          style: {
            stroke,
            strokeWidth: e.isCircular || isDirect ? 2.1 : 1.3,
            strokeDasharray: focusNode !== 'all' && !isDirect ? '5 4' : undefined,
          },
          markerEnd: { type: MarkerType.ArrowClosed, color: stroke, width: 13, height: 13 },
        };
      });

    // External packages attached to visible nodes
    if (showExternal && !cyclesOnly) {
      const extEdges = result.edges
        .filter((e) => e.targetType === 'external' && nodeDepths.has(e.source))
        .slice(0, 35);
      const extAdded = new Set<string>();
      for (const e of extEdges) {
        const pkgId = `pkg:${e.target}`;
        if (!extAdded.has(pkgId)) {
          extAdded.add(pkgId);
          const count = result.summary.externalPackages.find((p) => p.name === e.target)?.count ?? 1;
          nodes.push({
            id: pkgId,
            type: 'atlasExternal',
            position: { x: 0, y: 0 },
            data: { label: e.target, count },
          });
        }
        edges.push({
          id: `ext:${e.id}`,
          source: e.source,
          target: pkgId,
          style: { stroke: '#FBBF24', strokeWidth: 1, opacity: 0.45, strokeDasharray: '3 3' },
        });
      }
    }

    return {
      rawNodes: layoutWithDagre(nodes, edges, 'LR'),
      rawEdges: edges,
      directCount: direct,
      transitiveCount: transitive,
    };
  }, [result, focusNode, depth, direction, showExternal, cyclesOnly, theme]);

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>(rawNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(rawEdges);

  useEffect(() => {
    setNodes(rawNodes);
    setEdges(rawEdges);
  }, [rawNodes, rawEdges, setNodes, setEdges]);

  if (!result) {
    return (
      <div className="p-6 lg:p-10">
        <EmptyState
          icon={<GitFork className="h-6 w-6" />}
          title="No dependency graph loaded"
          description="Analyze a repository to inspect internal imports, external packages, direct vs transitive depth, and circular dependency candidates."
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
    <div className="flex h-full flex-col overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-surface/80 px-4 py-2.5 backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={focusNode}
            onChange={(e) => setFocusNode(e.target.value)}
            aria-label="Focus module"
            className="h-8 max-w-[240px] rounded-lg border border-border bg-surface-elevated/80 px-2 text-xs text-foreground focus:outline-none"
          >
            <option value="all">Full Graph (internal modules)</option>
            {result.files
              .filter((f) => f.language !== 'markdown')
              .map((f) => (
                <option key={f.path} value={f.path}>
                  Focus: {f.path}
                </option>
              ))}
          </select>

          {focusNode !== 'all' && (
            <>
              <select
                value={direction}
                onChange={(e) => setDirection(e.target.value as 'both' | 'outgoing' | 'incoming')}
                aria-label="Dependency direction"
                className="h-8 rounded-lg border border-border bg-surface-elevated/80 px-2 text-xs text-foreground focus:outline-none"
              >
                <option value="both">Both Directions</option>
                <option value="outgoing">Outgoing Imports</option>
                <option value="incoming">Incoming Dependents</option>
              </select>

              <label className="flex items-center gap-2 rounded-lg border border-border bg-surface-elevated/70 px-2.5 py-1 text-xs text-muted-foreground">
                <span>Depth</span>
                <input
                  type="range"
                  min={1}
                  max={5}
                  value={depth}
                  onChange={(e) => setDepth(Number(e.target.value))}
                  className="w-20 accent-primary"
                />
                <span className="font-mono font-semibold text-foreground">{depth}</span>
              </label>
            </>
          )}

          <Button
            size="sm"
            variant={showExternal ? 'default' : 'secondary'}
            onClick={() => setShowExternal((v) => !v)}
          >
            <Package className="h-3.5 w-3.5" /> External Pkgs
          </Button>

          <Button
            size="sm"
            variant={cyclesOnly ? 'destructive' : 'secondary'}
            onClick={() => setCyclesOnly((v) => !v)}
          >
            <AlertTriangle className="h-3.5 w-3.5" /> Cycles ({result.summary.circularCandidateCount})
          </Button>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {focusNode !== 'all' && (
            <>
              <Badge className="text-accent">Direct: {directCount}</Badge>
              <Badge className="text-primary">Transitive: {transitiveCount}</Badge>
            </>
          )}
          <Badge>{nodes.length} nodes</Badge>
        </div>
      </div>

      <div className="relative flex-1">
        {cyclesOnly && result.summary.circularCandidateCount === 0 ? (
          <div className="flex h-full items-center justify-center p-6">
            <EmptyState
              icon={<GitFork className="h-6 w-6 text-emerald-400" />}
              title="No circular dependency candidates detected"
              description="Tarjan strongly connected component analysis found zero import cycles among the analyzed internal modules."
              action={<Button variant="secondary" onClick={() => setCyclesOnly(false)}>Show Full Graph</Button>}
            />
          </div>
        ) : (
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            nodeTypes={ATLAS_NODE_TYPES}
            onNodeClick={(_, node) => {
              if (node.type === 'atlasModule') {
                if (focusNode === node.id) onSelectFile(node.id);
                else setFocusNode(node.id);
              }
            }}
            fitView
            fitViewOptions={{ padding: 0.2 }}
            minZoom={0.2}
            maxZoom={2.2}
            proOptions={{ hideAttribution: true }}
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={22}
              size={1.2}
              color={theme === 'dark' ? '#1E293B' : '#CBD5E1'}
            />
            <Controls position="bottom-left" showInteractive={false} />
            <MiniMap
              position="bottom-right"
              nodeColor={(n) => {
                if (n.type === 'atlasExternal') return '#FBBF24';
                const d = n.data as { layer?: keyof typeof LAYER_META };
                return d.layer ? LAYER_META[d.layer].color : '#64748B';
              }}
              maskColor={theme === 'dark' ? 'rgba(7, 9, 15, 0.72)' : 'rgba(241, 245, 249, 0.72)'}
            />
          </ReactFlow>
        )}

        <div className="pointer-events-none absolute top-3 left-3 rounded-lg border border-border/80 bg-surface/85 px-3 py-1.5 text-[11px] text-muted-foreground backdrop-blur-md">
          Click any module node to focus direct vs transitive dependencies. Amber dashed edges mark cycle candidates.
        </div>
      </div>
    </div>
  );
};
