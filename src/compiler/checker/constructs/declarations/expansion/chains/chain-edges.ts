/**
 * The edges of one chain of instances (instance-chains.ts, step-edges.ts): a set, since an edge is
 * a pair of type parameters and whether it expands, of which a chain makes few however long it is.
 * Kept as a list, two histories joined, a value's and the read's that found it, repeat what they
 * share, and a chain of n steps carries 2^n edges.
 */

import { typeKeys } from '../../../../types/identity/type-keys/index.ts';
import type { ArgumentEdge } from '../edges.ts';

export class ChainEdges {
  /** The edges of a chain no step was taken on. */
  static readonly none = new ChainEdges(new Map());
  readonly #edges: ReadonlyMap<string, ArgumentEdge>;

  private constructor(edges: ReadonlyMap<string, ArgumentEdge>) {
    this.#edges = edges;
  }

  get all(): readonly ArgumentEdge[] {
    return [...this.#edges.values()];
  }

  /** These edges and `more`: this very set where `more` holds none it doesn't. */
  joined(more: Iterable<ArgumentEdge>): ChainEdges {
    let edges: Map<string, ArgumentEdge> | undefined;
    for (const edge of more) {
      const key = `${typeKeys.identityOf(edge.from)} ${typeKeys.identityOf(edge.to)} ${edge.expanding}`;
      if (!(edges ?? this.#edges).has(key)) {
        edges ??= new Map(this.#edges);
        edges.set(key, edge);
      }
    }
    return edges === undefined ? this : new ChainEdges(edges);
  }
}
