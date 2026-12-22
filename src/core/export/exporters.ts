import type { AnalysisResult, DependencyEdge, ParsedFile } from '../../types/atlas';
import { LAYER_META, LANGUAGE_LABELS, formatBytes } from '../../lib/utils';

function sanitizeMermaidId(str: string): string {
  return 'n_' + str.replace(/[^a-zA-Z0-9]/g, '_');
}

function escapeMermaidLabel(str: string): string {
  return str.replace(/"/g, "'").replace(/[<>]/g, '');
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function generateMermaidArchitecture(result: AnalysisResult, maxNodes = 40): string {
  const lines: string[] = ['flowchart LR'];
  const codeFiles = result.files
    .filter((f) => f.language !== 'markdown')
    .sort((a, b) => {
      const ma = result.metrics[a.path];
      const mb = result.metrics[b.path];
      return (mb?.fanIn + mb?.fanOut || 0) - (ma?.fanIn + ma?.fanOut || 0);
    })
    .slice(0, maxNodes);

  const included = new Set(codeFiles.map((f) => f.path));

  // Group by top directory
  const byDir = new Map<string, ParsedFile[]>();
  for (const f of codeFiles) {
    const dir = f.directory || 'root';
    if (!byDir.has(dir)) byDir.set(dir, []);
    byDir.get(dir)!.push(f);
  }

  for (const [dir, dirFiles] of byDir.entries()) {
    lines.push(`  subgraph ${sanitizeMermaidId(dir)}["${escapeMermaidLabel(dir)}"]`);
    for (const f of dirFiles) {
      const id = sanitizeMermaidId(f.path);
      const label = escapeMermaidLabel(`${f.name} (${LAYER_META[f.layer].label})`);
      lines.push(`    ${id}["${label}"]`);
    }
    lines.push('  end');
  }

  for (const edge of result.edges) {
    if (edge.targetType !== 'internal') continue;
    if (!included.has(edge.source) || !included.has(edge.target)) continue;
    const src = sanitizeMermaidId(edge.source);
    const tgt = sanitizeMermaidId(edge.target);
    if (edge.isCircular) {
      lines.push(`  ${src} -. "cycle" .-> ${tgt}`);
    } else if (edge.confidence === 'inferred') {
      lines.push(`  ${src} -.-> ${tgt}`);
    } else {
      lines.push(`  ${src} --> ${tgt}`);
    }
  }

  return lines.join('\n');
}

export function generateMermaidDependencyGraph(result: AnalysisResult, includeExternal = false): string {
  const lines: string[] = ['graph TD'];
  const edges = result.edges
    .filter((e) => (includeExternal ? true : e.targetType === 'internal'))
    .slice(0, 60);

  const seenNodes = new Set<string>();
  const addNode = (id: string, label: string, external: boolean) => {
    if (seenNodes.has(id)) return;
    seenNodes.add(id);
    const clean = escapeMermaidLabel(label);
    lines.push(external ? `  ${id}(["${clean}"])` : `  ${id}["${clean}"]`);
  };

  for (const e of edges) {
    const srcId = sanitizeMermaidId(e.source);
    const tgtId = sanitizeMermaidId(e.targetType === 'external' ? `ext_${e.target}` : e.target);
    addNode(srcId, e.source.split('/').pop() ?? e.source, false);
    addNode(tgtId, e.targetType === 'external' ? e.target : e.target.split('/').pop() ?? e.target, e.targetType === 'external');
    lines.push(e.isCircular ? `  ${srcId} == "cycle" ==> ${tgtId}` : `  ${srcId} --> ${tgtId}`);
  }

  return lines.join('\n');
}

/**
 * Generates a clean standalone vector SVG architecture diagram directly
 * from analysis results (no DOM capture or CORS issues).
 */
export function generateArchitectureSvg(
  result: AnalysisResult,
  theme: 'dark' | 'light' = 'dark',
): string {
  const isDark = theme === 'dark';
  const bg = isDark ? '#07090F' : '#F8FAFC';
  const cardBg = isDark ? '#111622' : '#FFFFFF';
  const borderCol = isDark ? '#253047' : '#CBD5E1';
  const titleCol = isDark ? '#F1F5F9' : '#0F172A';
  const subCol = isDark ? '#94A3B8' : '#475569';
  const edgeCol = isDark ? '#475569' : '#94A3B8';

  const layerOrder = [
    'entry',
    'route',
    'controller',
    'component',
    'state',
    'service',
    'data',
    'utility',
    'module',
    'config',
    'view',
    'style',
  ] as const;

  const grouped = new Map<string, ParsedFile[]>();
  for (const layer of layerOrder) {
    const files = result.files.filter((f) => f.layer === layer).slice(0, 7);
    if (files.length > 0) grouped.set(layer, files);
  }

  const columns = Array.from(grouped.entries());
  const colW = 210;
  const colGap = 44;
  const rowH = 58;
  const rowGap = 16;
  const padX = 48;
  const padY = 92;

  const maxRows = Math.max(1, ...columns.map(([, list]) => list.length));
  const width = Math.max(920, padX * 2 + columns.length * colW + Math.max(0, columns.length - 1) * colGap);
  const height = Math.max(460, padY + 48 + maxRows * (rowH + rowGap) + 56);

  const positions = new Map<string, { x: number; y: number; cx: number; cy: number }>();
  const nodesSvg: string[] = [];

  columns.forEach(([layer, list], colIdx) => {
    const meta = LAYER_META[layer as keyof typeof LAYER_META];
    const x = padX + colIdx * (colW + colGap);

    nodesSvg.push(
      `<text x="${x}" y="${padY - 14}" font-family="Inter, sans-serif" font-size="11" font-weight="600" fill="${meta.color}" letter-spacing="0.06em">${escapeXml(meta.label.toUpperCase())}</text>`,
    );

    list.forEach((file, rowIdx) => {
      const y = padY + rowIdx * (rowH + rowGap);
      positions.set(file.path, { x, y, cx: x + colW / 2, cy: y + rowH / 2 });
      const shortName = file.name.length > 24 ? file.name.slice(0, 22) + '…' : file.name;
      const dirLabel = file.directory ? (file.directory.length > 26 ? '…' + file.directory.slice(-24) : file.directory) : 'root';

      nodesSvg.push(`
        <g>
          <rect x="${x}" y="${y}" width="${colW}" height="${rowH}" rx="10" fill="${cardBg}" stroke="${borderCol}" stroke-width="1.2" />
          <rect x="${x}" y="${y + 10}" width="3.5" height="${rowH - 20}" rx="2" fill="${meta.color}" />
          <text x="${x + 14}" y="${y + 24}" font-family="Inter, sans-serif" font-size="12.5" font-weight="600" fill="${titleCol}">${escapeXml(shortName)}</text>
          <text x="${x + 14}" y="${y + 42}" font-family="JetBrains Mono, monospace" font-size="10" fill="${subCol}">${escapeXml(dirLabel)} · ${file.lines}L</text>
        </g>
      `);
    });
  });

  const edgesSvg: string[] = [];
  const internalEdges: DependencyEdge[] = result.edges.filter((e) => e.targetType === 'internal');
  for (const edge of internalEdges) {
    const src = positions.get(edge.source);
    const tgt = positions.get(edge.target);
    if (!src || !tgt) continue;
    const x1 = src.x + colW;
    const y1 = src.cy;
    const x2 = tgt.x;
    const y2 = tgt.cy;
    const sameOrLeft = x2 <= src.x;
    const dx = sameOrLeft ? 60 : Math.max(36, Math.abs(x2 - x1) * 0.45);
    const stroke = edge.isCircular ? '#F59E0B' : edge.confidence === 'inferred' ? '#38BDF8' : edgeCol;
    const dash = edge.confidence === 'inferred' || edge.isCircular ? 'stroke-dasharray="5,4"' : '';
    const d = sameOrLeft
      ? `M ${src.cx} ${src.y + rowH} C ${src.cx} ${src.y + rowH + 34}, ${tgt.cx} ${tgt.y + rowH + 34}, ${tgt.cx} ${tgt.y + rowH}`
      : `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;

    edgesSvg.push(
      `<path d="${d}" fill="none" stroke="${stroke}" stroke-opacity="${edge.isCircular ? '0.85' : '0.45'}" stroke-width="${edge.isCircular ? '1.8' : '1.25'}" ${dash} marker-end="url(#arrow)" />`,
    );
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <marker id="arrow" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
      <polygon points="0 0, 8 3, 0 6" fill="${edgeCol}" />
    </marker>
    <linearGradient id="headerAccent" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#8B5CF6" />
      <stop offset="100%" stop-color="#38BDF8" />
    </linearGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="${bg}" />
  <rect x="0" y="0" width="${width}" height="3" fill="url(#headerAccent)" />
  <text x="${padX}" y="38" font-family="Inter, sans-serif" font-size="18" font-weight="700" fill="${titleCol}">${escapeXml(result.projectName)} — Architecture Map</text>
  <text x="${padX}" y="58" font-family="Inter, sans-serif" font-size="11.5" fill="${subCol}">${result.summary.totalFiles} files · ${result.summary.totalInternalEdges} internal edges · ${result.summary.totalExternalDeps} external packages · ${result.summary.totalApiEndpoints} API endpoints · Generated by RepoAtlas</text>
  <g>${edgesSvg.join('')}</g>
  <g>${nodesSvg.join('')}</g>
  <text x="${padX}" y="${height - 18}" font-family="Inter, sans-serif" font-size="10.5" fill="${subCol}">Solid edges: detected imports · Dashed blue: inferred resolution · Dashed amber: circular dependency candidate</text>
</svg>`;
}

export async function renderSvgToPngBlob(svgString: string, scale = 2): Promise<Blob> {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgString, 'image/svg+xml');
  const svgEl = doc.documentElement;
  const width = Number(svgEl.getAttribute('width')) || 1200;
  const height = Number(svgEl.getAttribute('height')) || 675;

  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Failed to rasterize SVG diagram.'));
      image.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context is unavailable.');
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);

    const pngBlob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!pngBlob) throw new Error('PNG encoding failed.');
    return pngBlob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function generateJsonGraphExport(result: AnalysisResult): string {
  const payload = {
    generator: 'RepoAtlas',
    schemaVersion: '1.0',
    project: {
      name: result.projectName,
      source: result.source,
      sourceUrl: result.sourceUrl ?? null,
      branch: result.branch ?? null,
      analyzedAt: new Date(result.analyzedAt).toISOString(),
    },
    summary: result.summary,
    nodes: result.files.map((f) => ({
      id: f.path,
      label: f.name,
      directory: f.directory,
      language: f.language,
      layer: f.layer,
      layerConfidence: f.layerConfidence,
      lines: f.lines,
      size: f.size,
      symbols: f.symbols.map((s) => ({ name: s.name, kind: s.kind, line: s.line, exported: s.exported })),
      metrics: result.metrics[f.path],
    })),
    edges: result.edges,
    apiEndpoints: result.apiEndpoints,
    insights: result.insights,
  };
  return JSON.stringify(payload, null, 2);
}

export function generateMarkdownDocumentation(result: AnalysisResult): string {
  const lines: string[] = [];
  lines.push(`# ${result.projectName} — Architecture Documentation`);
  lines.push('');
  lines.push(`> Generated locally by **RepoAtlas** on ${new Date(result.analyzedAt).toUTCString()}`);
  lines.push('');
  lines.push('## Summary');
  lines.push('');
  lines.push(`| Metric | Value |`);
  lines.push(`| :--- | :--- |`);
  lines.push(`| Analyzed Files | ${result.summary.totalFiles} |`);
  lines.push(`| Total Lines | ${result.summary.totalLines.toLocaleString()} |`);
  lines.push(`| Total Size | ${formatBytes(result.summary.totalBytes)} |`);
  lines.push(`| Extracted Symbols | ${result.summary.totalSymbols} |`);
  lines.push(`| Internal Import Edges | ${result.summary.totalInternalEdges} |`);
  lines.push(`| External Packages | ${result.summary.totalExternalDeps} |`);
  lines.push(`| Detected API Endpoints | ${result.summary.totalApiEndpoints} |`);
  lines.push(`| Circular Dependency Candidates | ${result.summary.circularCandidateCount} |`);
  lines.push(`| Analysis Duration | ${result.summary.durationMs} ms |`);
  lines.push('');

  lines.push('## Language Distribution');
  lines.push('');
  lines.push('| Language | Files | Lines | Share |');
  lines.push('| :--- | ---: | ---: | ---: |');
  for (const s of result.summary.languageStats) {
    lines.push(`| ${LANGUAGE_LABELS[s.language]} | ${s.files} | ${s.lines} | ${s.share}% |`);
  }
  lines.push('');

  lines.push('## Architecture Map (Mermaid)');
  lines.push('');
  lines.push('```mermaid');
  lines.push(generateMermaidArchitecture(result, 32));
  lines.push('```');
  lines.push('');

  lines.push('## Module Directory');
  lines.push('');
  for (const group of result.groups.slice(0, 20)) {
    lines.push(`### ${group.label} (${LAYER_META[group.layer].label})`);
    lines.push('');
    for (const path of group.filePaths) {
      const f = result.files.find((x) => x.path === path);
      if (!f) continue;
      const m = result.metrics[path];
      lines.push(`- \`${f.path}\` — ${f.lines} LOC, ${f.symbols.length} symbols, fan-in ${m?.fanIn ?? 0} / fan-out ${m?.fanOut ?? 0} (*${f.layerConfidence}*)`);
    }
    lines.push('');
  }

  if (result.apiEndpoints.length > 0) {
    lines.push('## Detected API Endpoints');
    lines.push('');
    lines.push('| Method | Path | Handler | Framework | Source | Confidence |');
    lines.push('| :--- | :--- | :--- | :--- | :--- | :--- |');
    for (const ep of result.apiEndpoints) {
      lines.push(`| \`${ep.method}\` | \`${ep.path}\` | \`${ep.handler}\` | ${ep.framework} | \`${ep.filePath}:${ep.line}\` | ${ep.confidence} |`);
    }
    lines.push('');
  }

  if (result.insights.length > 0) {
    lines.push('## Code Insights');
    lines.push('');
    for (const ins of result.insights) {
      lines.push(`- **${ins.title}** (${ins.severity}): ${ins.description}  \n  *Evidence:* \`${ins.evidence}\``);
    }
    lines.push('');
  }

  return lines.join('\n');
}

export function generateAnalysisReport(result: AnalysisResult): string {
  const md = generateMarkdownDocumentation(result);
  const topDeps = result.summary.externalPackages.slice(0, 15);
  const depSection = topDeps.length
    ? `\n## Top External Packages\n\n| Package | Files Referencing |\n| :--- | ---: |\n${topDeps.map((p) => `| \`${p.name}\` | ${p.count} |`).join('\n')}\n`
    : '';
  const disclaimer = `\n## Methodology & Limitations\n\n- Static analysis runs entirely in the browser without executing imported code.\n- JavaScript/TypeScript/JSX/TSX use the TypeScript Compiler AST API.\n- Python uses an indentation-aware structural parser; complex dynamic imports or runtime routing may not be captured.\n- Relationships marked **inferred** are heuristic path or convention matches, not confirmed runtime bugs.\n`;
  return `${md}${depSection}${disclaimer}`;
}
