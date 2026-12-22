import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  FileCode2,
  Braces,
  Webhook,
  Package,
  Network,
  X,
} from 'lucide-react';
import type { AnalysisResult, NavRoute, SearchDocument } from '../../types/atlas';
import { querySearchIndex } from '../../core/search/searchIndex';
import { cn } from '../../lib/utils';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  result: AnalysisResult | null;
  onJump: (view: NavRoute, filePath: string, line?: number) => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  open,
  onClose,
  result,
  onJump,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const hits = useMemo(() => {
    if (!result) return [];
    return querySearchIndex(result.searchIndex, query, 28);
  }, [result, query]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIdx((i) => Math.min(hits.length - 1, i + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIdx((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter' && hits[selectedIdx]) {
        e.preventDefault();
        const item = hits[selectedIdx];
        onJump(item.targetView, item.filePath, item.line);
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, hits, selectedIdx, onClose, onJump]);

  if (!open) return null;

  const iconFor = (type: SearchDocument['type']) => {
    switch (type) {
      case 'file':
        return <FileCode2 className="h-4 w-4 text-accent" />;
      case 'symbol':
        return <Braces className="h-4 w-4 text-primary" />;
      case 'api':
        return <Webhook className="h-4 w-4 text-emerald-400" />;
      case 'package':
        return <Package className="h-4 w-4 text-amber-400" />;
      default:
        return <Network className="h-4 w-4 text-sky-400" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-4 pt-[12vh] backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl animate-atlas-in"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Global codebase search"
      >
        <div className="flex items-center gap-2.5 border-b border-border/80 px-4 py-3">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              result
                ? `Search files, symbols, components, routes in ${result.projectName}...`
                : 'Load a repository first to search...'
            }
            className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <button
            onClick={onClose}
            className="rounded-md p-1 text-muted-foreground hover:bg-surface-hover hover:text-foreground"
            aria-label="Close search"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[400px] overflow-y-auto p-2">
          {!result ? (
            <p className="px-3 py-8 text-center text-sm text-muted-foreground">
              No repository is currently loaded. Start a new analysis or open a sample project.
            </p>
          ) : hits.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-muted-foreground">
              No matching files, symbols, or routes for “{query}”.
            </p>
          ) : (
            hits.map((item, idx) => (
              <button
                key={item.id}
                onClick={() => {
                  onJump(item.targetView, item.filePath, item.line);
                  onClose();
                }}
                onMouseEnter={() => setSelectedIdx(idx)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors',
                  idx === selectedIdx ? 'bg-primary/15 text-foreground' : 'text-foreground/90 hover:bg-surface-hover',
                )}
              >
                <span className="shrink-0">{iconFor(item.type)}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{item.title}</div>
                  <div className="truncate font-mono text-[11px] text-muted-foreground">
                    {item.subtitle}
                  </div>
                </div>
                <span className="shrink-0 rounded-md border border-border bg-surface-elevated px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                  {item.badge}
                </span>
              </button>
            ))
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border/70 bg-surface-elevated/40 px-4 py-2 text-[11px] text-muted-foreground">
          <span>↑↓ Navigate · Enter Open · Esc Close</span>
          <span>{hits.length} result{hits.length === 1 ? '' : 's'}</span>
        </div>
      </div>
    </div>
  );
};
