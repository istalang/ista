/**
 * What reaching an entry again while it computes throws under a cut (cycles.ts), where its table
 * has no stand-in: the cut opened after the entry started catches it and stands for the cycle.
 * Thrown nowhere else, so outside a cut such a reach stays the broken invariant it is.
 */

import type { Entry } from './entry.ts';

export class ReachedRunning extends Error {
  readonly entry: Entry<unknown>;

  constructor(entry: Entry<unknown>) {
    super(`An entry of '${entry.table}' was reached again while it computed, under a cut.`);
    this.entry = entry;
  }
}
