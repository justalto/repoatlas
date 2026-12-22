import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import '@xyflow/react/dist/style.css';
import {
  Search,
  RotateCcw,
  Maximize2,
  Minimize2,
  X,
  FileCode2,
  ArrowRight,
  Download,
  Sparkles,
  AlertTriangle,
  Network,
  Play,
} from 'lucide-react';
import type {
  AiProviderConfig,
  AnalysisResult,
  ArchitectureLayer,
  NavRoute,
  ParsedFile,
} from '../types/atlas';
import { ATLAS_NODE_TYPES } from '../components/graphs/AtlasNodes';
import { layoutWithDagre } from '../components/graphs/layoutHelper';
import { Badge, Button, EmptyState } from '../components/ui/primitives';
import { LAYER_META, downloadBlob, downloadTextFile } from '../lib/utils';
import { generateArchitectureSvg, renderSvgToPngBlob } from '../core/export/exporters';
import { isAiConfigured, runAiExplanation } from '../core/ai/provider';

interface ArchitectureExplorerViewProps {
  result: AnalysisResult | null;
  selectedPath: string | null;
  theme: 'dark' | 'light';
  aiConfig: AiProviderConfig;
  onSelectPath: (path: string | null) => void;
  onOpenInFileExplorer: (path: string) => void;
  onNavigate: (route: NavRoute) => void;
  onLoadSample: () => void;
}

export const ArchitectureExplorerView: React.FC<ArchitectureExplorerViewProps> = ({
  result,
  selectedPath,
  theme,
  aiConfig,
  onSelectPath,
  onOpenInFileExplorer,
  onNavigate,
  onLoadSample,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [layerFilter, setLayerFilter] = useState<ArchitectureLayer | 'all'>('all');
  const [confidenceFilter, setConfidenceFilter] = useState<'all' | 'detected' | 'inferred'>('all');
  const [groupMode, setGroupMode] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(() => new Set());
  const [aiResponse, setAiResponse] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Auto-collapse folders when analyzing larger repositories (>36 files)
  useEffect(() => {
    if (!result) return;
    if (result.files.length > 36) {
      setGroupMode(true);
      // Expand top 2 groups by default for progressive exploration
      const top = result.groups.slice(0, 2).map((g) => g.id);
      setExpandedGroups(new Set(top));
    } else {
      setGroupMode(false);
      setExpandedGroups(new Set(result.groups.map((g) => g.id)));
    }
  }, [result?.projectId]);

  const toggleGroup = useCallback((groupId: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  }, []);

  const fileMap = useMemo(() => {
    const map = new Map<string, ParsedFile>();
    result?.files.forEach((f) => map.set(f.path, f));
    return map;
  }, [result]);

  const availableLayers = useMemo(() => {
    if (!result) return [];
    const set = new Set(result.files.filter((f) => f.language !== 'markdown').map((f) => f.layer));
    return Array.from(set);
  }, [result]);

  const selectedFile = selectedPath ? fileMap.get(selectedPath) ?? null : null;

  // Build graph nodes & edges cleanly from real analysis result
  const { rawNodes, rawEdges } = useMemo(() => {
    if (!result) return { rawNodes: [] as Node[], rawEdges: [] as Edge[] };

    const q = searchQuery.trim().toLowerCase();
    const visibleFiles = result.files.filter((f) => {
      if (f.language === 'markdown') return false;
      if (layerFilter !== 'all' && f.layer !== layerFilter) return false;
      return true;
    });
    const visibleSet = new Set(visibleFiles.map((f) => f.path));

    // Connected neighborhood when a node is selected
    const neighborSet = new Set<string>();
    if (selectedPath) {
      neighborSet.add(selectedPath);
      for (const e of result.edges) {
        if (e.targetType !== 'internal') continue;
        if (e.source === selectedPath) neighborSet.add(e.target);
        if (e.target === selectedPath) neighborSet.add(e.source);
      }
    }

    const nodes: Node[] = [];
    const pathToNodeId = new Map<string, string>();

    if (groupMode) {
      const relevantGroups = result.groups.filter((g) => g.filePaths.some((p) => visibleSet.has(p)));
      for (const group of relevantGroups) {
        const gFiles = group.filePaths.filter((p) => visibleSet.has(p));
        const isExpanded = expandedGroups.has(group.id);
        if (!isExpanded) {
          nodes.push({
            id: group.id,
            type: 'atlasGroup',
            position: { x: 0, y: 0 },
            data: {
              groupId: group.id,
              label: group.label,
              directory: group.directory,
              layer: group.layer,
              fileCount: gFiles.length,
              expanded: false,
              onToggle: toggleGroup,
              isDimmed: Boolean(q && !group.label.toLowerCase().includes(q) && !gFiles.some((p) => p.toLowerCase().includes(q))),
            },
          });
          gFiles.forEach((fp) => pathToNodeId.set(fp, group.id));
        } else {
          gFiles.forEach((fp) => {
            const f = fileMap.get(fp);
            if (!f) return;
            const m = result.metrics[fp];
            const matchesSearch = !q || f.path.toLowerCase().includes(q) || f.symbols.some((s) => s.name.toLowerCase().includes(q));
            const dimmed = (q && !matchesSearch) || (selectedPath ? !neighborSet.has(fp) : false);
            nodes.push({
              id: fp,
              type: 'atlasModule',
              position: { x: 0, y: 0 },
              selected: selectedPath === fp,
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
                isOrphan: m?.isOrphan,
                isHighlighted: selectedPath ? neighborSet.has(fp) && fp !== selectedPath : Boolean(q && matchesSearch),
                isDimmed: dimmed,
              },
            });
            pathToNodeId.set(fp, fp);
          });
        }
      }
    } else {
      // Cap flat rendering at 75 nodes to guarantee silky 60fps interaction
      const capped = visibleFiles.slice(0, 75);
      for (const f of capped) {
        const m = result.metrics[f.path];
        const matchesSearch = !q || f.path.toLowerCase().includes(q) || f.symbols.some((s) => s.name.toLowerCase().includes(q));
        const dimmed = (q && !matchesSearch) || (selectedPath ? !neighborSet.has(f.path) : false);
        nodes.push({
          id: f.path,
          type: 'atlasModule',
          position: { x: 0, y: 0 },
          selected: selectedPath === f.path,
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
            isOrphan: m?.isOrphan,
            isHighlighted: selectedPath ? neighborSet.has(f.path) && f.path !== selectedPath : Boolean(q && matchesSearch),
            isDimmed: dimmed,
          },
        });
        pathToNodeId.set(f.path, f.path);
      }
    }

    const edges: Edge[] = [];
    const seen = new Set<string>();
    for (const e of result.edges) {
      if (e.targetType !== 'internal') continue;
      if (confidenceFilter !== 'all' && e.confidence !== confidenceFilter) continue;
      const src = pathToNodeId.get(e.source);
      const tgt = pathToNodeId.get(e.target);
      if (!src || !tgt || src === tgt) continue;
      const key = `${src}->${tgt}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const isActiveEdge = selectedPath ? e.source === selectedPath || e.target === selectedPath : false;
      const stroke = e.isCircular
        ? '#F59E0B'
        : isActiveEdge
          ? '#38BDF8'
          : e.confidence === 'inferred'
            ? '#818CF8'
            : theme === 'dark'
              ? '#475569'
              : '#94A3B8';

      edges.push({
        id: `ae:${key}`,
        source: src,
        target: tgt,
        animated: Boolean(e.isCircular || isActiveEdge),
        style: {
          stroke,
          strokeWidth: isActiveEdge || e.isCircular ? 2 : 1.35,
          strokeDasharray: e.confidence === 'inferred' ? '5 4' : undefined,
          opacity: selectedPath ? (isActiveEdge ? 0.95 : 0.16) : 0.65,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: stroke,
          width: 14,
          height: 14,
        },
      });
    }

    const laidOut = layoutWithDagre(nodes, edges, 'LR');
    return { rawNodes: laidOut, rawEdges: edges };
  }, [result, searchQuery, layerFilter, confidenceFilter, groupMode, expandedGroups, selectedPath, theme, fileMap, toggleGroup]);

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>(rawNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(rawEdges);

  useEffect(() => {
    setNodes(rawNodes);
    setEdges(rawEdges);
  }, [rawNodes, rawEdges, setNodes, setEdges]);

  const handleResetLayout = () => {
    setNodes(layoutWithDagre(rawNodes, rawEdges, 'LR'));
  };

  const handleExportSvg = () => {
    if (!result) return;
    const svg = generateArchitectureSvg(result, theme);
    downloadTextFile(`${result.projectName.replace(/[^\w-]/g, '_')}-architecture.svg`, svg, 'image/svg+xml');
  };

  const handleExportPng = async () => {
    if (!result) return;
    const svg = generateArchitectureSvg(result, theme);
    const blob = await renderSvgToPngBlob(svg, 2);
    downloadBlob(`${result.projectName.replace(/[^\w-]/g, '_')}-architecture.png`, blob);
  };

  const handleAiExplain = async (file: ParsedFile) => {
    setAiError(null);
    setAiResponse(null);
    if (!isAiConfigured(aiConfig)) {
      setAiError('No AI provider configured (or consent not granted). Visit Settings to connect an optional provider.');
      return;
    }
    setAiLoading(true);
    try {
      const resp = await runAiExplanation({
        config: aiConfig,
        task: 'explain-module',
        prompt: `Explain the responsibility of ${file.path}, its key functions/exports, and how it connects to surrounding modules.`,
        contextFiles: [file],
      });
      setAiResponse(resp.content);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI explanation failed.');
    } finally {
      setAiLoading(false);
    }
  };

  useEffect(() => {
    setAiResponse(null);
    setAiError(null);
  }, [selectedPath]);

  if (!result) {
    return (
      <div className="p-6 lg:p-10">
        <EmptyState
          icon={<Network className="h-6 w-6" />}
          title="No architecture map loaded"
          description="Import a GitHub repository, upload a ZIP archive, or explore a built-in sample to inspect interactive architecture layers."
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

  const incoming = selectedFile
    ? result.edges.filter((e) => e.targetType === 'internal' && e.target === selectedFile.path)
    : [];
  const outgoing = selectedFile
    ? result.edges.filter((e) => e.targetType === 'internal' && e.source === selectedFile.path)
    : [];
  const external = selectedFile
    ? result.edges.filter((e) => e.targetType === 'external' && e.source === selectedFile.path)
    : [];

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-surface/80 px-4 py-2.5 backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter nodes or symbols..."
              className="h-8 w-44 rounded-lg border border-input bg-surface-elevated/80 pl-8 pr-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/50 sm:w-52"
            />
          </div>

          <select
            value={layerFilter}
            onChange={(e) => setLayerFilter(e.target.value as ArchitectureLayer | 'all')}
            aria-label="Filter by architecture layer"
            className="h-8 rounded-lg border border-border bg-surface-elevated/80 px-2 text-xs text-foreground focus:outline-none"
          >
            <option value="all">All Layers</option>
            {availableLayers.map((layer) => (
              <option key={layer} value={layer}>
                {LAYER_META[layer].label}
              </option>
            ))}
          </select>

          <select
            value={confidenceFilter}
            onChange={(e) => setConfidenceFilter(e.target.value as 'all' | 'detected' | 'inferred')}
            aria-label="Filter by edge confidence"
            className="h-8 rounded-lg border border-border bg-surface-elevated/80 px-2 text-xs text-foreground focus:outline-none"
          >
            <option value="all">All Edges</option>
            <option value="detected">Detected Only</option>
            <option value="inferred">Inferred Only</option>
          </select>

          <Button
            size="sm"
            variant={groupMode ? 'default' : 'secondary'}
            onClick={() => setGroupMode((v) => !v)}
          >
            {groupMode ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            {groupMode ? 'Grouped' : 'Group Folders'}
          </Button>

          {groupMode && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                setExpandedGroups(
                  expandedGroups.size === result.groups.length
                    ? new Set()
                    : new Set(result.groups.map((g) => g.id)),
                )
              }
            >
              {expandedGroups.size === result.groups.length ? 'Collapse All' : 'Expand All'}
            </Button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <Button size="sm" variant="ghost" onClick={handleResetLayout} title="Reset layout">
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </Button>
          <Button size="sm" variant="secondary" onClick={handleExportSvg}>
            <Download className="h-3.5 w-3.5" /> SVG
          </Button>
          <Button size="sm" variant="secondary" onClick={handleExportPng}>
            PNG
          </Button>
        </div>
      </div>

      {/* Canvas + Inspector */}
      <div className="relative flex min-h-0 flex-1">
        <div className="h-full flex-1">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            nodeTypes={ATLAS_NODE_TYPES}
            onNodeClick={(_, node) => {
              if (node.type === 'atlasModule') {
                onSelectPath(node.id);
              }
            }}
            onPaneClick={() => onSelectPath(null)}
            fitView
            fitViewOptions={{ padding: 0.22 }}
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
                const d = n.data as { layer?: ArchitectureLayer };
                return d.layer ? LAYER_META[d.layer].color : '#64748B';
              }}
              maskColor={theme === 'dark' ? 'rgba(7, 9, 15, 0.72)' : 'rgba(241, 245, 249, 0.72)'}
            />
          </ReactFlow>

          {/* Compact Legend */}
          <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-3 rounded-lg border border-border/80 bg-surface/85 px-3 py-1.5 text-[10.5px] text-muted-foreground backdrop-blur-md">
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 bg-slate-400" /> Detected import
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 border-t border-dashed border-indigo-400" /> Inferred link
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 border-t border-dashed border-amber-400" /> Cycle candidate
            </span>
            <span className="font-mono text-foreground">{nodes.length} nodes · {edges.length} edges</span>
          </div>
        </div>

        {/* Node Details Drawer */}
        {selectedFile && (
          <aside className="absolute right-0 top-0 z-20 flex h-full w-full max-w-[340px] flex-col border-l border-border bg-surface/95 shadow-2xl backdrop-blur-md sm:static sm:w-[340px]">
            <div className="flex items-start justify-between gap-2 border-b border-border/80 px-4 py-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: LAYER_META[selectedFile.layer].color }}
                  />
                  <h2 className="truncate text-sm font-semibold text-foreground">{selectedFile.name}</h2>
                </div>
                <p className="mt-0.5 break-all font-mono text-[11px] text-muted-foreground">
                  {selectedFile.path}
                </p>
              </div>
              <button
                onClick={() => onSelectPath(null)}
                className="rounded-md p-1 text-muted-foreground hover:bg-surface-hover hover:text-foreground"
                aria-label="Close inspector"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
              <div className="flex flex-wrap gap-1.5">
                <Badge
                  style={{
                    color: LAYER_META[selectedFile.layer].color,
                    borderColor: LAYER_META[selectedFile.layer].border,
                    backgroundColor: LAYER_META[selectedFile.layer].bg,
                  }}
                >
                  {LAYER_META[selectedFile.layer].label}
                </Badge>
                <Badge>{selectedFile.layerConfidence}</Badge>
                <Badge>{selectedFile.lines} LOC</Badge>
                <Badge>{selectedFile.parser}</Badge>
              </div>

              <p className="rounded-lg border border-border/70 bg-surface-elevated/50 px-3 py-2 text-[11px] text-muted-foreground">
                <strong className="text-foreground">Classification basis:</strong> {selectedFile.layerReason}
              </p>

              {result.metrics[selectedFile.path]?.inCycle && (
                <div className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-300">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>Part of a detected circular dependency candidate.</span>
                </div>
              )}

              <div className="flex gap-2">
                <Button size="sm" className="flex-1" onClick={() => onOpenInFileExplorer(selectedFile.path)}>
                  <FileCode2 className="h-3.5 w-3.5" /> View Code
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => handleAiExplain(selectedFile)}
                  disabled={aiLoading}
                >
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                  {aiLoading ? 'Thinking...' : 'AI Explain'}
                </Button>
              </div>

              {aiError && (
                <p className="rounded-lg border border-border bg-surface-elevated/60 p-2.5 text-[11px] text-muted-foreground">
                  {aiError}
                </p>
              )}
              {aiResponse && (
                <div className="rounded-lg border border-primary/30 bg-primary/8 p-3 text-[11px] leading-relaxed text-foreground whitespace-pre-wrap">
                  {aiResponse}
                </div>
              )}

              {/* Symbols */}
              <div>
                <h3 className="mb-1.5 font-semibold text-foreground">
                  Functions & Symbols ({selectedFile.symbols.length})
                </h3>
                {selectedFile.symbols.length === 0 ? (
                  <p className="text-[11px] text-muted-foreground">No top-level symbols extracted.</p>
                ) : (
                  <div className="space-y-1">
                    {selectedFile.symbols.slice(0, 14).map((sym) => (
                      <div
                        key={sym.id}
                        className="flex items-center justify-between gap-2 rounded-md border border-border/60 bg-surface-elevated/40 px-2.5 py-1.5"
                      >
                        <span className="truncate font-mono text-[11px] text-foreground">{sym.name}</span>
                        <span className="shrink-0 text-[10px] text-muted-foreground">{sym.kind}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Imports */}
              <div>
                <h3 className="mb-1.5 font-semibold text-foreground">
                  Imports ({outgoing.length} internal, {external.length} external)
                </h3>
                <div className="space-y-1">
                  {outgoing.map((edge) => (
                    <button
                      key={edge.id}
                      onClick={() => onSelectPath(edge.target)}
                      className="flex w-full items-center justify-between gap-2 rounded-md border border-border/60 bg-surface-elevated/40 px-2.5 py-1.5 text-left hover:border-primary/40"
                    >
                      <span className="truncate font-mono text-[11px] text-accent">{edge.target}</span>
                      <ArrowRight className="h-3 w-3 shrink-0 text-muted-foreground" />
                    </button>
                  ))}
                  {external.slice(0, 10).map((edge) => (
                    <div
                      key={edge.id}
                      className="flex items-center justify-between rounded-md border border-border/50 px-2.5 py-1 font-mono text-[11px] text-muted-foreground"
                    >
                      <span className="truncate">{edge.target}</span>
                      <span className="text-[9.5px] uppercase">pkg</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Imported By */}
              <div>
                <h3 className="mb-1.5 font-semibold text-foreground">
                  Imported By ({incoming.length})
                </h3>
                {incoming.length === 0 ? (
                  <p className="text-[11px] text-muted-foreground">No internal modules import this file.</p>
                ) : (
                  <div className="space-y-1">
                    {incoming.map((edge) => (
                      <button
                        key={edge.id}
                        onClick={() => onSelectPath(edge.source)}
                        className="flex w-full items-center justify-between gap-2 rounded-md border border-border/60 bg-surface-elevated/40 px-2.5 py-1.5 text-left hover:border-primary/40"
                      >
                        <span className="truncate font-mono text-[11px] text-foreground">{edge.source}</span>
                        <ArrowRight className="h-3 w-3 shrink-0 text-muted-foreground" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
