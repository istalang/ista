/**
 * Who ran something, as both of a playground's protocols name it: a start's live code, a context,
 * or a job a context delegated.
 *
 * - **A start and a context are named apart by their kind,** never by a name alone: a host names
 *   its starts and a program its contexts, so a start `main` calling into a context `main` is
 *   ordinary, and one name for both would show them as one (the runtime keeps them apart likewise:
 *   runtime/observer/runs.ts `RunNamed`).
 * - **A job is its context's work, run as live code of the start serving it** (runtime `JobRan`):
 *   what it ran, where it waits and what it logged are its own, no start's and no line of the
 *   context's durable code, and each attempt of one is another. Where a reader asks whose track
 *   something is on, a job's is its context's (`trackOf`).
 */

/** A delegated job as it ran: its context, its number there, and which attempt of it. */
export interface JobNamed {
  readonly context: string;
  readonly number: number;
  readonly attempt: number;
}

/**
 * A start, by the name its session gave it, a context, by the name its program did, or an attempt
 * of a job a context delegated.
 */
export type RanBy =
  | { readonly start: string }
  | { readonly context: string }
  | { readonly job: JobNamed };

/** A start or a context: what has a track of its own. */
export type Track = Exclude<RanBy, { readonly job: JobNamed }>;

/** Whose track what `ran` did is on: its own, a job's its context's. */
export const trackOf = (ran: RanBy): Track => ('job' in ran ? { context: ran.job.context } : ran);

/** Whether what `first` and `second` did is on one track: one start, or one context with its jobs. */
export const sameTrack = (first: RanBy, second: RanBy): boolean =>
  sameRan(trackOf(first), trackOf(second));

/** The context `ran` is, or is a job of; none for a start. */
export const contextOf = (ran: RanBy): string | undefined => {
  const track = trackOf(ran);
  return 'context' in track ? track.context : undefined;
};

/**
 * The name of the statement record's stream of what `ran`: a start's live run, a context's durable
 * runs, or one attempt of a job (docs/arch/playground.md, The record). A context's name, the one
 * part a program spells, stands last.
 */
export function streamOf(ran: RanBy): string {
  if ('start' in ran) {
    return `start:${ran.start}`;
  }
  if ('context' in ran) {
    return `context:${ran.context}`;
  }
  const { context, number, attempt } = ran.job;
  return `job:${String(number)}:${String(attempt)}:${context}`;
}

/** Whose stream `stream` is: what `streamOf` named so. */
export function ranOf(stream: string): RanBy {
  const colon = stream.indexOf(':');
  const kind = stream.slice(0, colon);
  const name = stream.slice(colon + 1);
  if (kind !== 'job') {
    return kind === 'start' ? { start: name } : { context: name };
  }
  const [number = '', attempt = '', ...context] = name.split(':');
  return { job: { context: context.join(':'), number: Number(number), attempt: Number(attempt) } };
}

/** Whether `first` and `second` name the same start, the same context or the same attempt of a job. */
export function sameRan(first: RanBy | undefined, second: RanBy | undefined): boolean {
  if (first === undefined || second === undefined) {
    return first === second;
  }
  return streamOf(first) === streamOf(second);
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
 *   answer let through, a stand-in's own doing) or a stream with no record.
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
