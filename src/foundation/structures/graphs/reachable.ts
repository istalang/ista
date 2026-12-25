/**
 * The nodes or edges of a directed graph reachable from some of its nodes, for a graph known only
 * by asking each node for its own edges: a rule that judges a whole graph (a cycle, an expanding
 * edge) asks for the part its roots reach, never for every node of a program.
 *
 * The walk keeps its frontier on a stack of its own, so a long chain can't overflow the host's
 * stack, and visits each node once, so a cycle ends it. A walk over some nodes only filters its
 * roots and what `next` gives; none is written again beside these.
 */

/**
 * The edges of `roots`, and of every node those edges lead to, each node's edges taken once.
 * `targetOf` gives the node an edge leads to, or undefined for an edge leading out of the graph,
 * whose target's own edges aren't followed.
 */
export function edgesReachedFrom<Node, Edge>(
  roots: Iterable<Node>,
  edgesOf: (node: Node) => readonly Edge[],
  targetOf: (edge: Edge) => Node | undefined,
): readonly Edge[] {
  const visited = new Set<Node>();
  const pending = [...roots];
  const edges: Edge[] = [];
  for (let node = pending.pop(); node !== undefined; node = pending.pop()) {
    if (!visited.has(node)) {
      visited.add(node);
      const own = edgesOf(node);
      edges.push(...own);
      for (const edge of own) {
        const target = targetOf(edge);
        if (target !== undefined) {
          pending.push(target);
        }
      }
    }
  }
  return edges;
}

/**
 * `roots`, and every node a path from them reaches going `next`, each once, as it is reached: a
 * search stops at the one it looks for, and `next` is asked of a node only once the walk goes on.
 */
export function* eachReachedFrom<Node>(
  roots: Iterable<Node>,
  next: (node: Node) => Iterable<Node>,
): Generator<Node, void, undefined> {
  const reached = new Set<Node>();
  const pending = [...roots];
  for (let node = pending.pop(); node !== undefined; node = pending.pop()) {
    if (!reached.has(node)) {
      reached.add(node);
      yield node;
      pending.push(...next(node));
    }
  }
}

/** `roots`, and every node a path from them reaches going `next`, in the order reached. */
export function nodesReachedFrom<Node>(
  roots: Iterable<Node>,
  next: (node: Node) => Iterable<Node>,
): Set<Node> {
  return new Set(eachReachedFrom(roots, next));
}
