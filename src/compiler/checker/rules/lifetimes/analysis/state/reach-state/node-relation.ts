/**
 * A relation between an analysis's nodes (index.ts), as rows of numbers: one row per node related
 * to any, holding the number of each node it relates to, by the analysis's numbering
 * (node-numbering.ts).
 *
 * - **Bits, not sets,** once a row holds more than a few (structures/collections/number-set.ts).
 *   The analysis's relations run dense in a loop, most live values reaching most others, and every
 *   write adds a row's worth of pairs that mostly hold already, at each pass: a bit set again, or
 *   a row joined into another, costs a word, where a set pays a hash per pair. A row of a few
 *   costs those few, so a body making thousands of values, each related to a couple, stays linear.
 * - A row lists its nodes in the order they were numbered.
 * - **What relates to a node is a row too,** written by the same `add` as the pair, so forgetting a
 *   node costs what it relates to and what relates to it, never a pass over every row: a body
 *   making thousands of values ends each once. A relation holding every pair both ways (`symmetric`)
 *   reads its own rows for that, and adds the other way itself.
 */

import { NumberSet } from '../../../../../../../foundation/structures/collections/number-set.ts';
import { memo } from '../../../../../../../foundation/structures/memo/index.ts';
import type { NodeId } from '../node-numbering.ts';
import type { NodeNumbering } from './node-numbering.ts';

type Rows = Map<NodeId, NumberSet>;

export class NodeRelation {
  readonly #rows: Rows = new Map();
  /** What relates to each node (the banner). */
  readonly #sources: Rows;
  readonly #numbering: NodeNumbering;

  constructor(numbering: NodeNumbering, symmetric = false) {
    this.#numbering = numbering;
    this.#sources = symmetric ? this.#rows : new Map();
  }

  has(from: NodeId, to: NodeId): boolean {
    const number = this.#numbering.numberOf(to);
    return number !== undefined && this.#rows.get(from)?.has(number) === true;
  }

  add(from: NodeId, to: NodeId): void {
    rowIn(this.#rows, from).add(this.#numbering.number(to));
    rowIn(this.#sources, to).add(this.#numbering.number(from));
  }

  /** The nodes `from` relates to. */
  targets(from: NodeId): readonly NodeId[] {
    return this.#nodesOf(this.#rows.get(from));
  }

  /** The nodes relating to `to`. */
  sources(to: NodeId): readonly NodeId[] {
    return this.#nodesOf(this.#sources.get(to));
  }

  #nodesOf(row: NumberSet | undefined): readonly NodeId[] {
    return (row?.values() ?? []).map((number) => this.#numbering.nodeAt(number));
  }

  /** Relates `into` to what `from` relates to, but to `into` itself. */
  addAllOf(into: NodeId, from: NodeId): void {
    const source = this.#rows.get(from);
    if (source === undefined || into === from) {
      return;
    }
    const added = this.#missing(into, source);
    const own = this.#numbering.numberOf(into);
    if (own !== undefined) {
      added.delete(own);
    }
    this.#relate(into, added);
  }

  /** Relates `node` to nothing, and nothing to it. */
  delete(node: NodeId): void {
    const number = this.#numbering.numberOf(node);
    if (number !== undefined) {
      this.#forget(this.#rows, this.#sources, node, number);
      this.#forget(this.#sources, this.#rows, node, number);
    }
  }

  /** Drops `node`'s row of `own`, and `node`, numbered `number`, from the rows of `others` it names. */
  #forget(own: Rows, others: Rows, node: NodeId, number: number): void {
    const row = own.get(node);
    own.delete(node);
    for (const other of row?.values() ?? []) {
      others.get(this.#numbering.nodeAt(other))?.delete(number);
    }
  }

  /** Adds every pair of `other`, a relation over the same numbering and as symmetric. */
  join(other: NodeRelation): void {
    joinRows(this.#rows, other.#rows);
    if (this.#sources !== this.#rows) {
      joinRows(this.#sources, other.#sources);
    }
  }

  /** What `from` relates to, as bits by the numbering, its own: a reader changes none. */
  row(from: NodeId): NumberSet | undefined {
    return this.#rows.get(from);
  }

  /** Relates `from` to each of `bits`, by the numbering. */
  addRow(from: NodeId, bits: NumberSet): void {
    this.#relate(from, this.#missing(from, bits));
  }

  /** What of `bits` `from` doesn't relate to yet, a set of its own. */
  #missing(from: NodeId, bits: NumberSet): NumberSet {
    const known = this.#rows.get(from);
    return known === undefined ? bits.clone() : bits.without(known);
  }

  /** Relates `from` to each of `added`, none of which it relates to yet. */
  #relate(from: NodeId, added: NumberSet): void {
    if (added.isEmpty()) {
      return;
    }
    rowIn(this.#rows, from).addAll(added);
    const number = this.#numbering.number(from);
    for (const to of added.values()) {
      rowIn(this.#sources, this.#numbering.nodeAt(to)).add(number);
    }
  }

  /** How many pairs it holds. */
  size(): number {
    let count = 0;
    for (const row of this.#rows.values()) {
      count += row.size();
    }
    return count;
  }
}

function rowIn(rows: Rows, node: NodeId): NumberSet {
  return memo(rows, node, () => new NumberSet());
}

function joinRows(into: Rows, from: Rows): void {
  for (const [node, source] of from) {
    rowIn(into, node).addAll(source);
  }
}
