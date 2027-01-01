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

/** What names itself as the session's events do: a start or a context by name, a job by its own. */
type StandingNamed =
  | { readonly kind: 'start' | 'context'; readonly name: string }
  | ({ readonly kind: 'job' } & JobNamed);

/** Who `standing` is of: what a start, a context or a job told of itself names. */
export function ranOfStanding(standing: StandingNamed): RanBy {
  if (standing.kind === 'job') {
    const { context, number, attempt } = standing;
    return { job: { context, number, attempt } };
  }
  return standing.kind === 'start' ? { start: standing.name } : { context: standing.name };
}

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

/** Whether `one` and `other` name the same job of one context, whatever attempt of it; never where either is none. */
export const sameJob = (
  one: Pick<JobNamed, 'context' | 'number'> | undefined,
  other: Pick<JobNamed, 'context' | 'number'> | undefined,
): boolean =>
  one !== undefined &&
  other !== undefined &&
  one.context === other.context &&
  one.number === other.number;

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
