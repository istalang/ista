/**
 * What the graph tests share: reachability over a list of edges, as their oracle. It reads
 * `nodesReachedFrom`, which has a brute-force test of its own (reachable.test.ts).
 */

import { nodesReachedFrom } from './reachable.ts';
import type { GraphEdge } from './strongly-connected.ts';

/** Every node `start` reaches by one edge or more. */
export function reachedOver<Node>(
  edges: readonly GraphEdge<Node>[],
  start: Node,
): ReadonlySet<Node> {
  const next = (node: Node) => edges.filter(({ from }) => from === node).map(({ to }) => to);
  return nodesReachedFrom(next(start), next);
}
