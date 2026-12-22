import React, { useState } from 'react';
import {
  Bookmark,
  FolderGit2,
  Trash2,
  Edit3,
  Download,
  ExternalLink,
  ShieldCheck,
  Check,
  X,
} from 'lucide-react';
import type { AnalysisResult, NavRoute, SavedProjectMeta } from '../types/atlas';
import { Badge, Button, Card, EmptyState, Input } from '../components/ui/primitives';
import { formatRelativeTime } from '../lib/utils';

interface SavedProjectsViewProps {
  projects: SavedProjectMeta[];
  activeProjectId: string | null;
  activeResult: AnalysisResult | null;
  onOpenProject: (id: string) => void;
  onSaveCurrent: () => void;
  onRenameProject: (id: string, newName: string) => void;
  onDeleteProject: (id: string) => void;
  onExportProject: (id: string) => void;
  onClearAll: () => void;
  onNavigate: (route: NavRoute) => void;
}

export const SavedProjectsView: React.FC<SavedProjectsViewProps> = ({
  projects,
  activeProjectId,
  activeResult,
  onOpenProject,
  onSaveCurrent,
  onRenameProject,
  onDeleteProject,
  onExportProject,
  onClearAll,
  onNavigate,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const canSaveActive = activeResult && !projects.some((p) => p.id === activeResult.projectId);

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6 lg:p-8 animate-atlas-in">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Saved Projects</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Analyses stored locally inside your browser using IndexedDB. No repository contents are ever sent to a server.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {canSaveActive && (
            <Button size="sm" onClick={onSaveCurrent}>
              <Bookmark className="h-3.5 w-3.5" /> Save Active Project
            </Button>
          )}
          {projects.length > 0 && (
            confirmClear ? (
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => {
                    onClearAll();
                    setConfirmClear(false);
                  }}
                >
                  Confirm Clear All
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirmClear(false)}>
                  Cancel
                </Button>
              </div>
            ) : (
              <Button size="sm" variant="outline" onClick={() => setConfirmClear(true)}>
                <Trash2 className="h-3.5 w-3.5" /> Clear Stored Data
              </Button>
            )
          )}
        </div>
      </div>

      <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-4 py-2.5 text-xs text-emerald-300">
        <ShieldCheck className="h-4 w-4 shrink-0" />
        <span>
          Privacy guarantee: 100% of saved project snapshots live exclusively in your browser's local IndexedDB database.
        </span>
      </div>

      {projects.length === 0 ? (
        <EmptyState
          icon={<Bookmark className="h-6 w-6" />}
          title="No saved projects yet"
          description="Run an analysis from GitHub, ZIP, local files, or a sample repository and save it here to reopen instantly."
          action={
            <Button onClick={() => onNavigate('new-analysis')}>Start New Analysis</Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {projects.map((p) => {
            const isEditing = editingId === p.id;
            const isActive = activeProjectId === p.id;
            return (
              <Card
                key={p.id}
                className={`flex flex-col justify-between p-5 ${isActive ? 'border-primary/50 ring-1 ring-primary/25' : ''}`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary">
                        <FolderGit2 className="h-4 w-4" />
                      </div>
                      {isEditing ? (
                        <div className="flex flex-1 items-center gap-1.5">
                          <Input
                            value={draftName}
                            onChange={(e) => setDraftName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && draftName.trim()) {
                                onRenameProject(p.id, draftName.trim());
                                setEditingId(null);
                              } else if (e.key === 'Escape') {
                                setEditingId(null);
                              }
                            }}
                            className="h-8 text-xs"
                            autoFocus
                          />
                          <Button
                            size="icon"
                            variant="secondary"
                            onClick={() => {
                              if (draftName.trim()) onRenameProject(p.id, draftName.trim());
                              setEditingId(null);
                            }}
                            aria-label="Save name"
                          >
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => setEditingId(null)}
                            aria-label="Cancel rename"
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ) : (
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-foreground">{p.name}</div>
                          <div className="text-[11px] text-muted-foreground">
                            Analyzed {formatRelativeTime(p.analyzedAt)}
                          </div>
                        </div>
                      )}
                    </div>
                    <Badge>{p.source}</Badge>
                  </div>

                  <div className="mt-4 grid grid-cols-4 gap-2 text-center">
                    {[
                      { label: 'Files', value: p.totalFiles },
                      { label: 'Edges', value: p.totalEdges },
                      { label: 'Symbols', value: p.totalSymbols },
                      { label: 'Routes', value: p.totalApiEndpoints },
                    ].map((metric) => (
                      <div key={metric.label} className="rounded-lg border border-border/70 bg-surface-elevated/50 py-2">
                        <div className="text-xs font-bold text-foreground tabular-nums">{metric.value}</div>
                        <div className="text-[10px] text-muted-foreground">{metric.label}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
                  <div className="flex gap-1.5">
                    <Button size="sm" onClick={() => onOpenProject(p.id)}>
                      {isActive ? 'Reopen Map' : 'Open'}
                    </Button>
                    {p.sourceUrl && (
                      <a
                        href={p.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface-elevated text-muted-foreground hover:text-foreground"
                        title="Open on GitHub"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                  <div className="flex gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      title="Rename project"
                      onClick={() => {
                        setEditingId(p.id);
                        setDraftName(p.name);
                      }}
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      title="Export JSON data"
                      onClick={() => onExportProject(p.id)}
                    >
                      <Download className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      title="Delete project"
                      onClick={() => onDeleteProject(p.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
