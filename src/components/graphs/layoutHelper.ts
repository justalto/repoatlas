import dagre from '@dagrejs/dagre';
import type { Edge, Node } from '@xyflow/react';

export function layoutWithDagre(
  nodes: Node[],
  edges: Edge[],
  direction: 'LR' | 'TB' = 'LR',
): Node[] {
  if (nodes.length === 0) return nodes;
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({
    rankdir: direction,
    nodesep: direction === 'LR' ? 38 : 54,
    ranksep: direction === 'LR' ? 84 : 74,
    marginx: 32,
    marginy: 32,
  });

  for (const node of nodes) {
    const isGroup = node.type === 'atlasGroup';
    const isExt = node.type === 'atlasExternal';
    const isApi = node.type === 'atlasApi';
    const w = isGroup ? 236 : isExt ? 168 : isApi ? 230 : 212;
    const h = isGroup ? 86 : isExt ? 52 : isApi ? 64 : 74;
    g.setNode(node.id, { width: w, height: h });
  }

  for (const edge of edges) {
    if (g.hasNode(edge.source) && g.hasNode(edge.target)) {
      g.setEdge(edge.source, edge.target);
    }
  }

  dagre.layout(g);

  return nodes.map((node) => {
    const pos = g.node(node.id);
    if (!pos) return node;
    return {
      ...node,
      position: {
        x: pos.x - pos.width / 2,
        y: pos.y - pos.height / 2,
      },
    };
  });
}
