/**
 * Strongly connected components against their definition: two nodes share a component exactly
 * when each reaches the other, checked over random graphs by brute-force reachability. A chain of
 * runtime size is walked without the host's stack.
 */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { reachedOver } from './graphs.test-kit.ts';
import { cyclicEdges, stronglyConnected } from './strongly-connected.ts';

const graphs = fc.array(fc.record({ from: fc.nat(7), to: fc.nat(7) }), { maxLength: 20 });

describe('strongly connected components', () => {
  it('put two nodes on edges together exactly when each reaches the other', () => {
    fc.assert(
      fc.property(graphs, (edges) => {
        const componentOf = stronglyConnected(edges);
        const nodes = [...new Set(edges.flatMap(({ from, to }) => [from, to]))];
        for (const first of nodes) {
          for (const second of nodes) {
            const mutual =
              first === second ||
              (reachedOver(edges, first).has(second) && reachedOver(edges, second).has(first));
            expect(componentOf(first) === componentOf(second)).toBe(mutual);
          }
        }
      }),
    );
  });

  it('selects labelled edges on cycles in their original order', () => {
    fc.assert(
      fc.property(graphs, (edges) => {
        const labelled = edges.map((edge, label) => ({ ...edge, label }));
        const { cyclic } = cyclicEdges(labelled);
        expect(cyclic).toEqual(
          labelled.filter(({ from, to }) => from === to || reachedOver(edges, to).has(from)),
        );
      }),
    );
  });

  it('name the component of every node on an edge, and of no other', () => {
    fc.assert(
      fc.property(graphs, fc.nat(9), (edges, node) => {
        const onEdge = edges.some(({ from, to }) => from === node || to === node);
        expect(stronglyConnected(edges)(node) !== undefined).toBe(onEdge);
      }),
    );
  });

  it('walk a chain far longer than the host stack is deep', () => {
    const length = 100_000;
    const chain = Array.from({ length }, (_, node) => ({ from: node, to: node + 1 }));
    const componentOf = stronglyConnected([...chain, { from: length, to: 0 }]);
    expect(componentOf(length)).toBe(componentOf(0));
  });
});
