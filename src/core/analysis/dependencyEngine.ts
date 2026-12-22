import type { DependencyEdge, FileMetrics, ParsedFile } from '../../types/atlas';
import { createId } from '../../lib/utils';
import { resolveImportPath } from './pathResolver';

/**
 * Finds strongly connected components of size >= 2 (or self-loops)
 * using Tarjan's algorithm to detect circular dependency candidates.
 */
export function findCircularClusters(paths: string[], edges: DependencyEdge[]): string[][] {
  const adjacency = new Map<string, string[]>();
  for (const p of paths) adjacency.set(p, []);
  for (const edge of edges) {
    if (edge.targetType !== 'internal') continue;
    if (!adjacency.has(edge.source) || !adjacency.has(edge.target)) continue;
    adjacency.get(edge.source)!.push(edge.target);
  }

  let index = 0;
  const indices = new Map<string, number>();
  const lowlinks = new Map<string, number>();
  const onStack = new Set<string>();
  const stack: string[] = [];
  const clusters: string[][] = [];

  const strongConnect = (v: string) => {
    indices.set(v, index);
    lowlinks.set(v, index);
    index++;
    stack.push(v);
    onStack.add(v);

    for (const w of adjacency.get(v) ?? []) {
      if (!indices.has(w)) {
        strongConnect(w);
        lowlinks.set(v, Math.min(lowlinks.get(v)!, lowlinks.get(w)!));
      } else if (onStack.has(w)) {
        lowlinks.set(v, Math.min(lowlinks.get(v)!, indices.get(w)!));
      }
    }

    if (lowlinks.get(v) === indices.get(v)) {
      const scc: string[] = [];
      let w: string;
      do {
        w = stack.pop()!;
        onStack.delete(w);
        scc.push(w);
      } while (w !== v);

      const isSelfLoop = scc.length === 1 && (adjacency.get(v) ?? []).includes(v);
      if (scc.length > 1 || isSelfLoop) {
        clusters.push(scc.sort());
      }
    }
  };

  for (const p of paths) {
    if (!indices.has(p)) strongConnect(p);
  }

  return clusters;
}

export function buildDependencyGraph(
  files: ParsedFile[],
  tsconfigPaths: Record<string, string[]>,
): {
  edges: DependencyEdge[];
  metrics: Record<string, FileMetrics>;
  circularClusters: string[][];
  externalPackages: { name: string; count: number; files: string[] }[];
} {
  const pathSet = new Set(files.map((f) => f.path));
  const edges: DependencyEdge[] = [];
  const dedupe = new Set<string>();

  for (const file of files) {
    for (const imp of file.imports) {
      const resolved = resolveImportPath(file.path, imp.specifier, imp.kind, pathSet, tsconfigPaths);
      const edgeKey = `${file.path}=>${resolved.targetType}:${resolved.target}`;
      if (dedupe.has(edgeKey)) continue;
      dedupe.add(edgeKey);

      edges.push({
        id: createId('edge'),
        source: file.path,
        target: resolved.target,
        targetType: resolved.targetType,
        specifier: imp.specifier,
        symbols: imp.symbols,
        kind: imp.kind,
        confidence: resolved.confidence,
        isTypeOnly: imp.isTypeOnly,
        line: imp.line,
      });
    }
  }

  const circularClusters = findCircularClusters(
    files.map((f) => f.path),
    edges,
  );
  const cycleSet = new Set(circularClusters.flat());

  // Mark edges participating in cycles
  const clusterByNode = new Map<string, number>();
  circularClusters.forEach((cluster, idx) => {
    cluster.forEach((node) => clusterByNode.set(node, idx));
  });
  for (const edge of edges) {
    if (
      edge.targetType === 'internal' &&
      clusterByNode.has(edge.source) &&
      clusterByNode.get(edge.source) === clusterByNode.get(edge.target)
    ) {
      edge.isCircular = true;
    }
  }

  // Compute fan-in, fan-out, coupling, external package usage
  const fanInMap = new Map<string, number>();
  const fanOutMap = new Map<string, number>();
  const extCountMap = new Map<string, number>();
  const pkgFiles = new Map<string, Set<string>>();

  for (const edge of edges) {
    if (edge.targetType === 'internal') {
      fanOutMap.set(edge.source, (fanOutMap.get(edge.source) ?? 0) + 1);
      fanInMap.set(edge.target, (fanInMap.get(edge.target) ?? 0) + 1);
    } else {
      extCountMap.set(edge.source, (extCountMap.get(edge.source) ?? 0) + 1);
      if (!pkgFiles.has(edge.target)) pkgFiles.set(edge.target, new Set());
      pkgFiles.get(edge.target)!.add(edge.source);
    }
  }

  const metrics: Record<string, FileMetrics> = {};
  for (const file of files) {
    const fanIn = fanInMap.get(file.path) ?? 0;
    const fanOut = fanOutMap.get(file.path) ?? 0;
    const externalDepCount = extCountMap.get(file.path) ?? 0;
    const isCode = !['json', 'markdown', 'css', 'html', 'other'].includes(file.language);
    const isEntry = file.layer === 'entry';
    const isOrphan =
      isCode &&
      !isEntry &&
      file.layer !== 'test' &&
      file.layer !== 'config' &&
      file.layer !== 'route' &&
      fanIn === 0 &&
      fanOut === 0;

    // Coupling score combines total internal connectivity weighted by balance
    const couplingScore = fanIn + fanOut + Math.min(externalDepCount, 6) * 0.4;

    metrics[file.path] = {
      path: file.path,
      fanIn,
      fanOut,
      externalDepCount,
      symbolCount: file.symbols.length,
      exportCount: file.exports.length,
      lines: file.lines,
      size: file.size,
      isOrphan,
      isEntryPoint: isEntry,
      inCycle: cycleSet.has(file.path),
      couplingScore: Number(couplingScore.toFixed(1)),
    };
  }

  const externalPackages = Array.from(pkgFiles.entries())
    .map(([name, fileSet]) => ({
      name,
      count: fileSet.size,
      files: Array.from(fileSet).sort(),
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  return { edges, metrics, circularClusters, externalPackages };
}

/**
 * Returns nodes and edges within `depth` hops of `rootPath` (both outgoing and optional incoming),
 * distinguishing direct (depth=1) from transitive (depth>1) connections.
 */
export function computeSubgraphByDepth(
  rootPath: string,
  edges: DependencyEdge[],
  maxDepth: number,
  direction: 'outgoing' | 'incoming' | 'both' = 'both',
): {
  nodeDepths: Map<string, number>;
  edges: DependencyEdge[];
} {
  const nodeDepths = new Map<string, number>([[rootPath, 0]]);
  const queue: { path: string; depth: number }[] = [{ path: rootPath, depth: 0 }];
  const selectedEdges: DependencyEdge[] = [];
  const seenEdgeIds = new Set<string>();

  while (queue.length > 0) {
    const { path, depth } = queue.shift()!;
    if (depth >= maxDepth) continue;

    for (const edge of edges) {
      if (edge.targetType !== 'internal') continue;

      if ((direction === 'outgoing' || direction === 'both') && edge.source === path) {
        if (!seenEdgeIds.has(edge.id)) {
          seenEdgeIds.add(edge.id);
          selectedEdges.push(edge);
        }
        if (!nodeDepths.has(edge.target)) {
          nodeDepths.set(edge.target, depth + 1);
          queue.push({ path: edge.target, depth: depth + 1 });
        }
      }

      if ((direction === 'incoming' || direction === 'both') && edge.target === path) {
        if (!seenEdgeIds.has(edge.id)) {
          seenEdgeIds.add(edge.id);
          selectedEdges.push(edge);
        }
        if (!nodeDepths.has(edge.source)) {
          nodeDepths.set(edge.source, depth + 1);
          queue.push({ path: edge.source, depth: depth + 1 });
        }
      }
    }
  }

  return { nodeDepths, edges: selectedEdges };
}
