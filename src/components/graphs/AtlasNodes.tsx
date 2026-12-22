import React from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import {
  ChevronDown,
  ChevronRight,
  Folder,
  AlertTriangle,
  Package,
  Webhook,
} from 'lucide-react';
import type { ArchitectureLayer, RelationshipConfidence } from '../../types/atlas';
import { LAYER_META, cn } from '../../lib/utils';

export interface ModuleNodeData extends Record<string, unknown> {
  label: string;
  path: string;
  directory: string;
  layer: ArchitectureLayer;
  confidence: RelationshipConfidence;
  lines: number;
  symbols: number;
  fanIn: number;
  fanOut: number;
  inCycle?: boolean;
  isOrphan?: boolean;
  isHighlighted?: boolean;
  isDimmed?: boolean;
  depthBadge?: string;
}

export const AtlasModuleNode: React.FC<NodeProps> = ({ data, selected }) => {
  const d = data as ModuleNodeData;
  const meta = LAYER_META[d.layer];

  return (
    <div
      className={cn(
        'relative w-[212px] rounded-xl border bg-surface/95 px-3 py-2.5 shadow-panel backdrop-blur-sm transition-all duration-150',
        selected
          ? 'border-primary ring-2 ring-primary/35 shadow-glow'
          : d.inCycle
            ? 'border-amber-500/60'
            : d.isHighlighted
              ? 'border-accent/70 shadow-glow-blue'
              : 'border-border/90 hover:border-primary/45',
        d.isDimmed && 'opacity-30',
      )}
    >
      <div
        className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-r-full"
        style={{ backgroundColor: meta.color }}
      />
      <Handle type="target" position={Position.Left} className="!h-2 !w-2 !border-surface !bg-muted-foreground/70" />
      <div className="flex items-start justify-between gap-2 pl-1.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[12.5px] font-semibold text-foreground">{d.label}</span>
            {d.inCycle && (
              <span title="Circular dependency candidate">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              </span>
            )}
          </div>
          <div className="mt-0.5 truncate font-mono text-[10px] text-muted-foreground">
            {d.directory || 'root'}
          </div>
        </div>
        <span
          className="shrink-0 rounded px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide"
          style={{ color: meta.color, backgroundColor: meta.bg }}
        >
          {meta.label.split(' ')[0]}
        </span>
      </div>

      <div className="mt-2 flex items-center justify-between border-t border-border/60 pt-1.5 pl-1.5 text-[10px] text-muted-foreground tabular-nums">
        <span>{d.lines}L · {d.symbols} sym</span>
        <span className="flex items-center gap-1.5">
          {d.depthBadge && (
            <span className="rounded bg-accent/15 px-1 text-[9px] font-semibold text-accent">
              {d.depthBadge}
            </span>
          )}
          <span>↓{d.fanIn} ↑{d.fanOut}</span>
        </span>
      </div>
      <Handle type="source" position={Position.Right} className="!h-2 !w-2 !border-surface !bg-primary/80" />
    </div>
  );
};

export interface GroupNodeData extends Record<string, unknown> {
  label: string;
  directory: string;
  layer: ArchitectureLayer;
  fileCount: number;
  expanded: boolean;
  onToggle: (groupId: string) => void;
  groupId: string;
  isDimmed?: boolean;
}

export const AtlasGroupNode: React.FC<NodeProps> = ({ data }) => {
  const d = data as GroupNodeData;
  const meta = LAYER_META[d.layer];

  return (
    <button
      onClick={() => d.onToggle(d.groupId)}
      className={cn(
        'group flex w-[236px] flex-col rounded-xl border border-dashed bg-surface-elevated/90 px-3.5 py-3 text-left shadow-panel backdrop-blur-md transition-all hover:border-primary/60 hover:shadow-glow',
        d.isDimmed && 'opacity-35',
      )}
      style={{ borderColor: meta.border }}
    >
      <Handle type="target" position={Position.Left} className="!h-2 !w-2 !bg-muted-foreground/60" />
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Folder className="h-4 w-4 shrink-0" style={{ color: meta.color }} />
          <span className="truncate text-[13px] font-semibold text-foreground">{d.label}</span>
        </div>
        {d.expanded ? (
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
        ) : (
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
        )}
      </div>
      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
        <span>{d.fileCount} file{d.fileCount === 1 ? '' : 's'}</span>
        <span style={{ color: meta.color }} className="font-medium">
          {d.expanded ? 'Click to collapse' : 'Click to expand'}
        </span>
      </div>
      <Handle type="source" position={Position.Right} className="!h-2 !w-2 !bg-primary/70" />
    </button>
  );
};

export interface ExternalNodeData extends Record<string, unknown> {
  label: string;
  count: number;
  isDimmed?: boolean;
}

export const AtlasExternalNode: React.FC<NodeProps> = ({ data }) => {
  const d = data as ExternalNodeData;
  return (
    <div
      className={cn(
        'flex w-[168px] items-center gap-2 rounded-full border border-border/90 bg-surface-elevated/95 px-3 py-2 shadow-sm',
        d.isDimmed && 'opacity-30',
      )}
    >
      <Handle type="target" position={Position.Left} className="!h-2 !w-2 !bg-amber-400/80" />
      <Package className="h-3.5 w-3.5 shrink-0 text-amber-400" />
      <div className="min-w-0 flex-1">
        <div className="truncate font-mono text-[11px] font-medium text-foreground">{d.label}</div>
        <div className="text-[9.5px] text-muted-foreground">{d.count} ref{d.count === 1 ? '' : 's'}</div>
      </div>
    </div>
  );
};

export interface ApiNodeData extends Record<string, unknown> {
  method: string;
  path: string;
  handler: string;
  framework: string;
}

const METHOD_COLORS: Record<string, string> = {
  GET: '#38BDF8',
  POST: '#34D399',
  PUT: '#FBBF24',
  PATCH: '#A78BFA',
  DELETE: '#F87171',
  ALL: '#94A3B8',
};

export const AtlasApiNode: React.FC<NodeProps> = ({ data }) => {
  const d = data as ApiNodeData;
  const color = METHOD_COLORS[d.method] ?? '#94A3B8';
  return (
    <div className="w-[230px] rounded-xl border border-border bg-surface/95 px-3 py-2.5 shadow-panel">
      <Handle type="target" position={Position.Left} className="!h-2 !w-2 !bg-accent" />
      <div className="flex items-center gap-2">
        <span
          className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold"
          style={{ color, backgroundColor: `${color}22` }}
        >
          {d.method}
        </span>
        <span className="truncate font-mono text-[11.5px] font-semibold text-foreground">{d.path}</span>
      </div>
      <div className="mt-1.5 flex items-center justify-between text-[10.5px] text-muted-foreground">
        <span className="flex items-center gap-1 truncate">
          <Webhook className="h-3 w-3 shrink-0" />
          {d.handler}
        </span>
        <span className="shrink-0 uppercase">{d.framework}</span>
      </div>
      <Handle type="source" position={Position.Right} className="!h-2 !w-2 !bg-primary" />
    </div>
  );
};

export const ATLAS_NODE_TYPES = {
  atlasModule: AtlasModuleNode,
  atlasGroup: AtlasGroupNode,
  atlasExternal: AtlasExternalNode,
  atlasApi: AtlasApiNode,
};
