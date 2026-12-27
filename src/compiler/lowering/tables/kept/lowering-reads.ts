/**
 * What lowering an entry read of the checker, logged so a program taking the entry over
 * (kept-reuse.ts) reads it again: a constant's call is computed inside an entry of its checker's
 * revision, which must hold everything its program was lowered from, also the bodies another
 * constant's program lowered for it. A lowering no constant asked for logs nothing (`unlogged`):
 * what it takes over is the std's alone, which no edit changes.
 */

import type { SyntaxNode } from '../../../syntax/tree/index.ts';
import type { RecordedClean } from '../../checked-reading.ts';
import { LoweredMistake } from '../../declared-types.ts';

/** A function entry by its key, or a type entry by its table key. */
export interface ReadOwner {
  readonly kind: 'function' | 'type';
  readonly key: string;
  /** The declaration whose code the entry runs, which a cycle through its lowering names. */
  readonly of?: SyntaxNode | undefined;
}

export interface LoweringReads {
  /** What `lower` gives, what it reads logged as the reads of lowering `owner`. */
  readonly during: <Lowered>(owner: ReadOwner, lower: () => Lowered) => Lowered;
  /**
   * Whether the reads of lowering `owner` are logged, which the entry computing now then reads
   * again: it depends on all of them.
   */
  readonly again: (owner: ReadOwner) => boolean;
}

/**
 * `reads`, each lowering logged asking `clean` as a result constants share does
 * (`CheckedClean.shared`): what is logged holds what is true of the entry alone, and what a
 * constant's call runs is noted in the constant's entry, by the one lowering it as by one taking it
 * over. The constant's own check is asked at two moments, either refusing the entry
 * (`LoweredMistake`): **before**, of what the constant itself has reached, its own instantiations
 * among it, which the shared entry can't see and whose body must not be written where one of them
 * is refused; and **after**, once back in the constant's entry, of what the lowering asked
 * (`settled`).
 */
export function sharedReads(reads: LoweringReads, clean: RecordedClean): LoweringReads {
  return {
    again: reads.again,
    during: (owner, lower) => {
      if (!clean.before()) {
        throw new LoweredMistake('A constant reaches a mistake checking reported.');
      }
      const lowered = reads.during(owner, () => clean.sharing(lower));
      if (!clean.settled()) {
        throw new LoweredMistake(
          'Code lowered for a constant reaches a mistake checking reported.',
        );
      }
      return lowered;
    },
  };
}

/** The reads of a lowering computed inside no entry: none logged. */
export const unlogged: LoweringReads = {
  during: (_owner, lower) => lower(),
  again: () => false,
};
