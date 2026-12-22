import React, { useMemo, useState } from 'react';
import hljs from 'highlight.js/lib/core';
import typescript from 'highlight.js/lib/languages/typescript';
import javascript from 'highlight.js/lib/languages/javascript';
import python from 'highlight.js/lib/languages/python';
import json from 'highlight.js/lib/languages/json';
import css from 'highlight.js/lib/languages/css';
import xml from 'highlight.js/lib/languages/xml';
import markdown from 'highlight.js/lib/languages/markdown';
import {
  ChevronDown,
  ChevronRight,
  FileCode2,
  Folder,
  FolderTree,
  Network,
  Play,
  Search,
  Copy,
  Check,
  AlertTriangle,
} from 'lucide-react';
import type { AnalysisResult, NavRoute, ParsedFile, SupportedLanguage } from '../types/atlas';
import { Badge, Button, EmptyState } from '../components/ui/primitives';
import { LANGUAGE_COLORS, LANGUAGE_LABELS, LAYER_META, cn, formatBytes } from '../lib/utils';

hljs.registerLanguage('typescript', typescript);
hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('python', python);
hljs.registerLanguage('json', json);
hljs.registerLanguage('css', css);
hljs.registerLanguage('xml', xml);
hljs.registerLanguage('markdown', markdown);

interface TreeNode {
  name: string;
  path: string;
  isDir: boolean;
  children: TreeNode[];
  file?: ParsedFile;
}

function buildFileTree(files: ParsedFile[]): TreeNode[] {
  const root: TreeNode = { name: '', path: '', isDir: true, children: [] };
  for (const file of files) {
    const parts = file.path.split('/');
    let curr = root;
    let built = '';
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      built = built ? `${built}/${part}` : part;
      const isLast = i === parts.length - 1;
      let child = curr.children.find((c) => c.name === part && c.isDir === !isLast);
      if (!child) {
        child = {
          name: part,
          path: built,
          isDir: !isLast,
          children: [],
          file: isLast ? file : undefined,
        };
        curr.children.push(child);
      }
      curr = child;
    }
  }

  const sortTree = (nodes: TreeNode[]) => {
    nodes.sort((a, b) => {
      if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    nodes.forEach((n) => sortTree(n.children));
  };
  sortTree(root.children);
  return root.children;
}

function highlightCode(content: string, lang: SupportedLanguage): string {
  const map: Record<SupportedLanguage, string> = {
    typescript: 'typescript',
    tsx: 'typescript',
    javascript: 'javascript',
    jsx: 'javascript',
    python: 'python',
    json: 'json',
    css: 'css',
    html: 'xml',
    markdown: 'markdown',
    other: 'plaintext',
  };
  const hlLang = map[lang];
  if (hlLang === 'plaintext') {
    return content.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  try {
    return hljs.highlight(content, { language: hlLang, ignoreIllegals: true }).value;
  } catch {
    return content.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
}

interface FileExplorerViewProps {
  result: AnalysisResult | null;
  selectedPath: string | null;
  highlightLine?: number | null;
  onSelectPath: (path: string) => void;
  onJumpToArchitecture: (path: string) => void;
  onNavigate: (route: NavRoute) => void;
  onLoadSample: () => void;
}

export const FileExplorerView: React.FC<FileExplorerViewProps> = ({
  result,
  selectedPath,
  highlightLine,
  onSelectPath,
  onJumpToArchitecture,
  onNavigate,
  onLoadSample,
}) => {
  const [search, setSearch] = useState('');
  const [langFilter, setLangFilter] = useState<SupportedLanguage | 'all'>('all');
  const [collapsedDirs, setCollapsedDirs] = useState<Set<string>>(() => new Set());
  const [copied, setCopied] = useState(false);

  const filteredFiles = useMemo(() => {
    if (!result) return [];
    const q = search.trim().toLowerCase();
    return result.files.filter((f) => {
      if (langFilter !== 'all' && f.language !== langFilter) return false;
      if (q && !f.path.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [result, search, langFilter]);

  const tree = useMemo(() => buildFileTree(filteredFiles), [filteredFiles]);

  const activeFile = useMemo(() => {
    if (!result) return null;
    if (selectedPath) {
      const hit = result.files.find((f) => f.path === selectedPath);
      if (hit) return hit;
    }
    return filteredFiles[0] ?? result.files[0] ?? null;
  }, [result, selectedPath, filteredFiles]);

  const highlightedLines = useMemo(() => {
    if (!activeFile) return [];
    const html = highlightCode(activeFile.content, activeFile.language);
    return html.split('\n');
  }, [activeFile]);

  const toggleDir = (path: string) => {
    setCollapsedDirs((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const renderTree = (nodes: TreeNode[], depth = 0): React.ReactNode =>
    nodes.map((node) => {
      if (node.isDir) {
        const isCollapsed = collapsedDirs.has(node.path) && !search.trim();
        return (
          <div key={node.path}>
            <button
              onClick={() => toggleDir(node.path)}
              style={{ paddingLeft: `${8 + depth * 12}px` }}
              className="flex w-full items-center gap-1.5 rounded-md py-1.5 pr-2 text-left text-xs font-medium text-muted-foreground hover:bg-surface-hover hover:text-foreground"
            >
              {isCollapsed ? (
                <ChevronRight className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 shrink-0" />
              )}
              <Folder className="h-3.5 w-3.5 shrink-0 text-primary/80" />
              <span className="truncate">{node.name}</span>
            </button>
            {!isCollapsed && renderTree(node.children, depth + 1)}
          </div>
        );
      }

      const file = node.file!;
      const active = activeFile?.path === file.path;
      return (
        <button
          key={node.path}
          onClick={() => onSelectPath(file.path)}
          style={{ paddingLeft: `${22 + depth * 12}px` }}
          className={cn(
            'flex w-full items-center gap-2 rounded-md py-1.5 pr-2 text-left text-xs transition-colors',
            active
              ? 'bg-primary/15 font-medium text-foreground'
              : 'text-foreground/80 hover:bg-surface-hover',
          )}
        >
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: LANGUAGE_COLORS[file.language] }}
          />
          <span className="truncate">{node.name}</span>
          <span className="ml-auto shrink-0 font-mono text-[10px] text-muted-foreground">
            {file.lines}L
          </span>
        </button>
      );
    });

  if (!result) {
    return (
      <div className="p-6 lg:p-10">
        <EmptyState
          icon={<FolderTree className="h-6 w-6" />}
          title="No repository files to explore"
          description="Load a repository to browse its folder tree, syntax-highlighted code preview, metadata, and related modules."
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

  const incoming = activeFile
    ? result.edges.filter((e) => e.targetType === 'internal' && e.target === activeFile.path)
    : [];
  const outgoing = activeFile
    ? result.edges.filter((e) => e.targetType === 'internal' && e.source === activeFile.path)
    : [];

  return (
    <div className="flex h-full flex-col overflow-hidden lg:flex-row">
      {/* Left Tree Panel */}
      <aside className="flex max-h-[260px] w-full shrink-0 flex-col border-b border-border/70 bg-surface/75 lg:max-h-none lg:w-[290px] lg:border-b-0 lg:border-r">
        <div className="space-y-2 border-b border-border/70 p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search file paths..."
              className="h-8 w-full rounded-lg border border-input bg-surface-elevated/80 pl-8 pr-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/50"
            />
          </div>
          <select
            value={langFilter}
            onChange={(e) => setLangFilter(e.target.value as SupportedLanguage | 'all')}
            aria-label="Filter by language"
            className="h-7 w-full rounded-md border border-border bg-surface-elevated/80 px-2 text-[11px] text-foreground focus:outline-none"
          >
            <option value="all">All file types ({result.files.length})</option>
            {result.summary.languageStats.map((s) => (
              <option key={s.language} value={s.language}>
                {LANGUAGE_LABELS[s.language]} ({s.files})
              </option>
            ))}
          </select>
        </div>

        <div className="flex-1 overflow-y-auto p-2">{renderTree(tree)}</div>
      </aside>

      {/* Main Code Preview */}
      <section className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {activeFile ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-surface/80 px-4 py-2.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <FileCode2 className="h-4 w-4 shrink-0 text-primary" />
                  <span className="truncate font-mono text-xs font-semibold text-foreground">
                    {activeFile.path}
                  </span>
                  <Badge
                    style={{
                      color: LAYER_META[activeFile.layer].color,
                      borderColor: LAYER_META[activeFile.layer].border,
                    }}
                  >
                    {LAYER_META[activeFile.layer].label}
                  </Badge>
                </div>
                <div className="mt-0.5 flex flex-wrap gap-3 text-[11px] text-muted-foreground">
                  <span>{LANGUAGE_LABELS[activeFile.language]}</span>
                  <span>{activeFile.lines} lines</span>
                  <span>{formatBytes(activeFile.size)}</span>
                  <span>{activeFile.symbols.length} symbols</span>
                  <span>Parser: {activeFile.parser}</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    navigator.clipboard?.writeText(activeFile.content);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  }}
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </Button>
                <Button size="sm" onClick={() => onJumpToArchitecture(activeFile.path)}>
                  <Network className="h-3.5 w-3.5" /> View in Graph
                </Button>
              </div>
            </div>

            {activeFile.truncated && (
              <div className="flex items-center gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-1.5 text-[11px] text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>Large file preview truncated according to configured size limit. File contents are never executed.</span>
              </div>
            )}

            <div className="flex min-h-0 flex-1 flex-col xl:flex-row">
              <div className="flex-1 overflow-auto bg-slate-50 dark:bg-[#080B13] font-mono text-[12px] leading-6">
                <table className="w-full border-collapse">
                  <tbody>
                    {highlightedLines.map((lineHtml, idx) => {
                      const ln = idx + 1;
                      const isHit = highlightLine === ln;
                      return (
                        <tr
                          key={ln}
                          className={cn(isHit && 'bg-primary/18')}
                        >
                          <td className="w-12 select-none border-r border-border/40 pr-3 text-right text-[11px] text-muted-foreground/60 tabular-nums">
                            {ln}
                          </td>
                          <td
                            className="whitespace-pre pl-4 pr-6 text-foreground/90 hljs"
                            dangerouslySetInnerHTML={{ __html: lineHtml || ' ' }}
                          />
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Related Modules Strip */}
              <aside className="w-full shrink-0 space-y-4 overflow-y-auto border-t border-border/70 bg-surface/75 p-4 text-xs xl:w-[250px] xl:border-t-0 xl:border-l">
                <div>
                  <h3 className="font-semibold text-foreground">Symbols ({activeFile.symbols.length})</h3>
                  <div className="mt-2 space-y-1">
                    {activeFile.symbols.length === 0 ? (
                      <p className="text-[11px] text-muted-foreground">None extracted.</p>
                    ) : (
                      activeFile.symbols.slice(0, 15).map((s) => (
                        <div key={s.id} className="flex items-center justify-between gap-2 rounded bg-surface-elevated/60 px-2 py-1">
                          <span className="truncate font-mono text-[11px]">{s.name}</span>
                          <span className="text-[10px] text-muted-foreground">L{s.line}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="font-semibold text-foreground">Imports ({outgoing.length})</h3>
                  <div className="mt-2 space-y-1">
                    {outgoing.length === 0 ? (
                      <p className="text-[11px] text-muted-foreground">No internal imports.</p>
                    ) : (
                      outgoing.map((e) => (
                        <button
                          key={e.id}
                          onClick={() => onSelectPath(e.target)}
                          className="block w-full truncate rounded bg-surface-elevated/60 px-2 py-1 text-left font-mono text-[11px] text-accent hover:bg-surface-hover"
                        >
                          {e.target}
                        </button>
                      ))
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="font-semibold text-foreground">Imported By ({incoming.length})</h3>
                  <div className="mt-2 space-y-1">
                    {incoming.length === 0 ? (
                      <p className="text-[11px] text-muted-foreground">No internal dependents.</p>
                    ) : (
                      incoming.map((e) => (
                        <button
                          key={e.id}
                          onClick={() => onSelectPath(e.source)}
                          className="block w-full truncate rounded bg-surface-elevated/60 px-2 py-1 text-left font-mono text-[11px] text-foreground hover:bg-surface-hover"
                        >
                          {e.source}
                        </button>
                      ))
                    )}
                  </div>
                </div>
              </aside>
            </div>
          </>
        ) : null}
      </section>
    </div>
  );
};
