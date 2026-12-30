/**
 * Who ran something, as both of a playground's protocols name it: a start's live code, or a
 * context. The two are named apart by their kind, never by a name alone: a host names its starts
 * and a program its contexts, so a start `main` calling into a context `main` is ordinary, and
 * one name for both would show them as one (the runtime keeps them apart likewise:
 * runtime/instance-state.ts `RunNamed`).
 */

/** A start, by the name its session gave it, or a context, by the name its program did. */
export type RanBy = { readonly start: string } | { readonly context: string };

/** Whether `first` and `second` name the same start or the same context. */
export function sameRan(first: RanBy | undefined, second: RanBy | undefined): boolean {
  if (first === undefined || second === undefined) {
    return first === second;
  }
  return 'start' in first
    ? 'start' in second && first.start === second.start
    : 'context' in second && first.context === second.context;
}

/**
 * The name of the statement record's stream of what `ran`: a start's live run, or a context's
 * durable runs (docs/arch/playground.md, The record).
 */
export const streamOf = (ran: RanBy): string =>
  'start' in ran ? `start:${ran.start}` : `context:${ran.context}`;

/** Whose stream `stream` is: what `streamOf` named so. */
export function ranOf(stream: string): RanBy {
  const colon = stream.indexOf(':');
  const name = stream.slice(colon + 1);
  return stream.slice(0, colon) === 'start' ? { start: name } : { context: name };
}

/** A timer by whose it is and when it is due: a run's earliest. */
export interface TimerNamed {
  readonly of: RanBy;
  readonly at: number;
}
