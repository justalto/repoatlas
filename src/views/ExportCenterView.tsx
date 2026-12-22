import React, { useEffect, useMemo, useRef, useState } from 'react';
import mermaid from 'mermaid';
import {
  Download,
  Copy,
  Check,
  FileCode2,
  Image as ImageIcon,
  FileJson,
  FileText,
  Play,
} from 'lucide-react';
import type { AnalysisResult, NavRoute } from '../types/atlas';
import { Button, Card, EmptyState } from '../components/ui/primitives';
import {
  generateAnalysisReport,
  generateArchitectureSvg,
  generateJsonGraphExport,
  generateMarkdownDocumentation,
  generateMermaidArchitecture,
  generateMermaidDependencyGraph,
  renderSvgToPngBlob,
} from '../core/export/exporters';
import { cn, downloadBlob, downloadTextFile } from '../lib/utils';

type ExportFormat =
  | 'svg'
  | 'png'
  | 'mermaid-arch'
  | 'mermaid-deps'
  | 'json'
  | 'markdown'
  | 'report';

interface ExportCenterViewProps {
  result: AnalysisResult | null;
  theme: 'dark' | 'light';
  onExportLogged: (label: string) => void;
  onNavigate: (route: NavRoute) => void;
  onLoadSample: () => void;
}

const FORMATS: { id: ExportFormat; label: string; ext: string; icon: React.ComponentType<{ className?: string }>; desc: string }[] = [
  { id: 'svg', label: 'Architecture SVG', ext: '.svg', icon: ImageIcon, desc: 'Scalable vector architecture diagram with layer columns and confidence styling.' },
  { id: 'png', label: 'Architecture PNG', ext: '.png', icon: ImageIcon, desc: 'High-DPI raster image ready for READMEs, PRs, and presentations.' },
  { id: 'mermaid-arch', label: 'Mermaid Architecture', ext: '.mmd', icon: FileCode2, desc: 'GitHub-renderable Mermaid flowchart grouped by folder.' },
  { id: 'mermaid-deps', label: 'Mermaid Dependencies', ext: '.mmd', icon: FileCode2, desc: 'Direct import & cycle candidate graph in Mermaid syntax.' },
  { id: 'json', label: 'JSON Graph Data', ext: '.json', icon: FileJson, desc: 'Structured nodes, edges, metrics, APIs, and insights.' },
  { id: 'markdown', label: 'Markdown Docs', ext: '.md', icon: FileText, desc: 'Clean architecture docs with summary table and Mermaid block.' },
  { id: 'report', label: 'Full Analysis Report', ext: '-report.md', icon: FileText, desc: 'Comprehensive report including top packages and methodology notes.' },
];

export const ExportCenterView: React.FC<ExportCenterViewProps> = ({
  result,
  theme,
  onExportLogged,
  onNavigate,
  onLoadSample,
}) => {
  const [format, setFormat] = useState<ExportFormat>('svg');
  const [copied, setCopied] = useState(false);
  const [mermaidSvg, setMermaidSvg] = useState<string>('');
  const [pngBusy, setPngBusy] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);

  const output = useMemo(() => {
    if (!result) return '';
    switch (format) {
      case 'svg':
      case 'png':
        return generateArchitectureSvg(result, theme);
      case 'mermaid-arch':
        return generateMermaidArchitecture(result);
      case 'mermaid-deps':
        return generateMermaidDependencyGraph(result, true);
      case 'json':
        return generateJsonGraphExport(result);
      case 'markdown':
        return generateMarkdownDocumentation(result);
      case 'report':
        return generateAnalysisReport(result);
    }
  }, [result, format, theme]);

  useEffect(() => {
    if (!result || (format !== 'mermaid-arch' && format !== 'mermaid-deps')) {
      setMermaidSvg('');
      return;
    }
    let cancelled = false;
    mermaid.initialize({
      startOnLoad: false,
      theme: theme === 'dark' ? 'dark' : 'default',
      securityLevel: 'strict',
    });
    const id = `ra_mermaid_${Date.now()}`;
    mermaid
      .render(id, output)
      .then((res) => {
        if (!cancelled) setMermaidSvg(res.svg);
      })
      .catch(() => {
        if (!cancelled) setMermaidSvg('');
      });
    return () => {
      cancelled = true;
    };
  }, [output, format, theme, result]);

  if (!result) {
    return (
      <div className="p-6 lg:p-10">
        <EmptyState
          icon={<Download className="h-6 w-6" />}
          title="Nothing to export yet"
          description="Load a repository to export vector SVG diagrams, high-DPI PNGs, Mermaid graphs, JSON data, and Markdown architecture documentation."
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

  const slug = result.projectName.replace(/[^\w-]/g, '_');

  const handleDownload = async () => {
    const meta = FORMATS.find((f) => f.id === format)!;
    if (format === 'png') {
      setPngBusy(true);
      try {
        const blob = await renderSvgToPngBlob(output, 2);
        downloadBlob(`${slug}-architecture.png`, blob);
        onExportLogged('Architecture PNG');
      } finally {
        setPngBusy(false);
      }
      return;
    }
    const mime =
      format === 'svg'
        ? 'image/svg+xml'
        : format === 'json'
          ? 'application/json'
          : 'text/markdown;charset=utf-8';
    downloadTextFile(`${slug}-${format}${meta.ext}`, output, mime);
    onExportLogged(meta.label);
  };

  return (
    <div className="mx-auto flex h-full max-w-7xl flex-col gap-5 p-4 sm:p-6 lg:p-8 animate-atlas-in">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Export Center</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Export crisp diagrams and documentation for <span className="font-medium text-foreground">{result.projectName}</span> directly from your browser.
          </p>
        </div>

        <div className="flex gap-2">
          {format !== 'png' && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                navigator.clipboard?.writeText(output);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </Button>
          )}
          <Button size="sm" onClick={handleDownload} disabled={pngBusy}>
            <Download className="h-3.5 w-3.5" />
            {pngBusy ? 'Rendering PNG...' : `Download ${FORMATS.find((f) => f.id === format)?.ext}`}
          </Button>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-2 lg:col-span-4">
          {FORMATS.map((f) => {
            const Icon = f.icon;
            const active = format === f.id;
            return (
              <button
                key={f.id}
                onClick={() => setFormat(f.id)}
                className={cn(
                  'flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-all',
                  active
                    ? 'border-primary/50 bg-primary/12 shadow-sm'
                    : 'border-border/80 bg-surface/80 hover:border-primary/35 hover:bg-surface-elevated/80',
                )}
              >
                <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', active ? 'text-primary' : 'text-muted-foreground')} />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-foreground">{f.label}</span>
                    <span className="font-mono text-[10px] text-muted-foreground">{f.ext}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">{f.desc}</p>
                </div>
              </button>
            );
          })}
        </div>

        <Card className="flex min-h-[380px] flex-col overflow-hidden lg:col-span-8">
          <div className="border-b border-border/70 bg-surface-elevated/50 px-4 py-2 text-xs font-medium text-muted-foreground">
            Live Preview — {FORMATS.find((f) => f.id === format)?.label}
          </div>
          <div ref={previewRef} className="flex-1 overflow-auto p-4">
            {format === 'svg' || format === 'png' ? (
              <div
                className="overflow-auto rounded-lg border border-border/60"
                dangerouslySetInnerHTML={{ __html: output }}
              />
            ) : (format === 'mermaid-arch' || format === 'mermaid-deps') && mermaidSvg ? (
              <div className="space-y-4">
                <div
                  className="overflow-auto rounded-lg border border-border/60 bg-surface-elevated/40 p-4"
                  dangerouslySetInnerHTML={{ __html: mermaidSvg }}
                />
                <pre className="overflow-auto rounded-lg border border-border/60 bg-[#080B13] p-3 font-mono text-[11px] text-slate-300">
                  {output}
                </pre>
              </div>
            ) : (
              <pre className="overflow-auto whitespace-pre-wrap break-words rounded-lg border border-border/60 bg-[#080B13] p-4 font-mono text-[11.5px] leading-relaxed text-slate-200">
                {output}
              </pre>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};
