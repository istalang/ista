/**
 * Who ran something, as both of a playground's protocols name it: a start's live code, or a
 * context. The two are named apart by their kind, never by a name alone: a host names its starts
 * and a program its contexts, so a start `main` calling into a context `main` is ordinary, and
 * one name for both would show them as one (the runtime keeps them apart likewise:
 * runtime/observer/runs.ts `RunNamed`).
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

/** An instant some timer of a run is due at: what fires, every timer of that run due by then together. */
export interface TimerNamed {
  readonly of: RanBy;
  readonly at: number;
}

/**
 * A timer something awaits, by the future it fills in its run (awaited.ts `Awaited.timer`): what
 * is shown, two of one instant being two.
 */
export interface TimerWaiting extends TimerNamed {
  readonly timer: number;
}

/**
 * Where in a run something happened, as its session tells it: enough to order it against any
 * place a page looks at (page/held/run-there.ts), a line as well as a moment.
 *
 * - `before`: it happened before the moment so numbered, after every one below: how many moments
 *   had happened as the session heard of it. The order among every stream.
 * - `ran`: the stream whose code did it, where one is known to have, and the last step of its
 *   record then: the order within that stream, a line's. None for what no stream's code did (an
 *   answer let through, a job's live code, a stand-in's own doing) or a stream with no record.
 *
 * Two orders, since neither says the other: a stream's moments are told as it stops, so `before`
 * is the same for all a stretch did, and a step says nothing of another stream.
 */
export interface Where {
  readonly before: number;
  readonly ran?: { readonly stream: string; readonly step: number };
}

/** Who asked a start the session made: the person at a page, or a stand-in's host half. */
export type StartedBy = 'person' | { readonly standIn: string };
