/**
 * What lowering an entry read of the checker, logged so a program taking the entry over
 * (kept-reuse.ts) reads it again: a constant's call is computed inside an entry of its checker's
 * revision, which must hold everything its program was lowered from, also the bodies another
 * constant's program lowered for it. A lowering no constant asked for logs nothing (`unlogged`):
 * what it takes over is the std's alone, which no edit changes.
 */

/** A function entry by its key, or a type entry by its table key. */
export interface ReadOwner {
  readonly kind: 'function' | 'type';
  readonly key: string;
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

/** The reads of a lowering computed inside no entry: none logged. */
export const unlogged: LoweringReads = {
  during: (_owner, lower) => lower(),
  again: () => false,
};
