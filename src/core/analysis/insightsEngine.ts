import type {
  CodeInsight,
  DependencyEdge,
  FileMetrics,
  LanguageStat,
  ParsedFile,
} from '../../types/atlas';
import { LANGUAGE_LABELS, createId, formatBytes } from '../../lib/utils';

export function generateInsights(
  files: ParsedFile[],
  edges: DependencyEdge[],
  metrics: Record<string, FileMetrics>,
  circularClusters: string[][],
  externalPackages: { name: string; count: number; files: string[] }[],
  languageStats: LanguageStat[],
): CodeInsight[] {
  const insights: CodeInsight[] = [];
  const metricList = Object.values(metrics);

  // 1. Circular dependency candidates
  for (const cluster of circularClusters.slice(0, 5)) {
    insights.push({
      id: createId('ins'),
      category: 'cycle',
      severity: 'attention',
      title: `Possible circular dependency (${cluster.length} module${cluster.length === 1 ? '' : 's'})`,
      description:
        'Static import analysis detected a strongly connected cycle. Circular references can complicate refactoring, tree-shaking, or initialization order.',
      evidence: `Tarjan SCC cycle path: ${cluster.join(' ↔ ')}`,
      relatedPaths: cluster,
      metricValue: `${cluster.length} files`,
    });
  }

  // 2. Entry points
  const entryPoints = files.filter((f) => f.layer === 'entry');
  if (entryPoints.length > 0) {
    insights.push({
      id: createId('ins'),
      category: 'entry',
      severity: 'info',
      title: `${entryPoints.length} entry point${entryPoints.length === 1 ? '' : 's'} identified`,
      description:
        'Start reading the codebase from these bootstrap modules to trace execution and dependency flow outward.',
      evidence: entryPoints.map((e) => `${e.path} (${e.layerConfidence}: ${e.layerReason})`).slice(0, 5).join(' • '),
      relatedPaths: entryPoints.map((e) => e.path),
      metricValue: `${entryPoints.length}`,
    });
  }

  // 3. Most connected modules (hubs)
  const topConnected = [...metricList]
    .filter((m) => m.fanIn + m.fanOut >= 2)
    .sort((a, b) => b.fanIn + b.fanOut - (a.fanIn + a.fanOut))
    .slice(0, 3);
  for (const hub of topConnected) {
    insights.push({
      id: createId('ins'),
      category: 'connectivity',
      severity: hub.fanIn >= 5 ? 'notice' : 'info',
      title: `High-connectivity module: ${hub.path.split('/').pop()}`,
      description:
        `Imported by ${hub.fanIn} internal module${hub.fanIn === 1 ? '' : 's'} and imports ${hub.fanOut} internal module${hub.fanOut === 1 ? '' : 's'}. Changes here can ripple broadly.`,
      evidence: `Fan-in: ${hub.fanIn}, Fan-out: ${hub.fanOut}, External deps: ${hub.externalDepCount}`,
      relatedPaths: [hub.path],
      metricValue: `${hub.fanIn + hub.fanOut} links`,
    });
  }

  // 4. High coupling hotspots
  const highCoupling = [...metricList]
    .filter((m) => m.couplingScore >= 5)
    .sort((a, b) => b.couplingScore - a.couplingScore)
    .slice(0, 3);
  if (highCoupling.length > 0) {
    const top = highCoupling[0];
    insights.push({
      id: createId('ins'),
      category: 'coupling',
      severity: 'notice',
      title: `Highest coupling area: ${top.path}`,
      description:
        'Combines significant internal fan-in/fan-out with external dependencies. Consider checking whether responsibilities can be separated.',
      evidence: `Coupling score ${top.couplingScore} (fan-in ${top.fanIn}, fan-out ${top.fanOut}, external ${top.externalDepCount})`,
      relatedPaths: highCoupling.map((h) => h.path),
      metricValue: `${top.couplingScore}`,
    });
  }

  // 5. Largest files
  const largest = [...files]
    .filter((f) => f.language !== 'json' && f.language !== 'markdown')
    .sort((a, b) => b.lines - a.lines)
    .slice(0, 3);
  if (largest.length > 0 && largest[0].lines >= 80) {
    insights.push({
      id: createId('ins'),
      category: 'size',
      severity: largest[0].lines >= 350 ? 'notice' : 'info',
      title: `Largest source file: ${largest[0].path.split('/').pop()}`,
      description:
        `Contains ${largest[0].lines} lines (${formatBytes(largest[0].size)}) and ${largest[0].symbols.length} extracted symbols.`,
      evidence: largest.map((f) => `${f.path}: ${f.lines} lines`).join(' • '),
      relatedPaths: largest.map((f) => f.path),
      metricValue: `${largest[0].lines} LOC`,
    });
  }

  // 6. Orphan module candidates
  const orphans = metricList.filter((m) => m.isOrphan);
  if (orphans.length > 0) {
    insights.push({
      id: createId('ins'),
      category: 'orphan',
      severity: 'notice',
      title: `${orphans.length} isolated module candidate${orphans.length === 1 ? '' : 's'}`,
      description:
        'These source files have zero detected incoming or outgoing internal imports. They may be standalone scripts, dynamic imports, unused code, or external entry points.',
      evidence: orphans.slice(0, 6).map((o) => o.path).join(', '),
      relatedPaths: orphans.map((o) => o.path),
      metricValue: `${orphans.length}`,
    });
  }

  // 7. Dependency concentration
  if (externalPackages.length > 0) {
    const topPkg = externalPackages[0];
    const totalExtRefs = edges.filter((e) => e.targetType === 'external').length;
    const concentration = totalExtRefs > 0 ? Math.round((topPkg.count / totalExtRefs) * 100) : 0;
    insights.push({
      id: createId('ins'),
      category: 'dependency',
      severity: 'info',
      title: `Most referenced dependency: ${topPkg.name}`,
      description: `Imported across ${topPkg.count} file${topPkg.count === 1 ? '' : 's'}, accounting for ${concentration}% of external import edges.`,
      evidence: `Files: ${topPkg.files.slice(0, 5).join(', ')}`,
      relatedPaths: topPkg.files,
      metricValue: `${concentration}%`,
    });
  }

  // 8. Language / file type distribution
  if (languageStats.length > 0) {
    const primary = languageStats[0];
    insights.push({
      id: createId('ins'),
      category: 'distribution',
      severity: 'info',
      title: `Primary language: ${LANGUAGE_LABELS[primary.language]} (${primary.share}%)`,
      description: `Repository spans ${languageStats.length} file type${languageStats.length === 1 ? '' : 's'} across ${files.length} analyzed files.`,
      evidence: languageStats.slice(0, 5).map((s) => `${LANGUAGE_LABELS[s.language]}: ${s.files} files (${s.share}%)`).join(' • '),
      relatedPaths: [],
      metricValue: `${primary.share}%`,
    });
  }

  return insights;
}
