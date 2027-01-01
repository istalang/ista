/**
 * The lanes a context's delegated jobs are drawn in (rows.ts): each job a line of its
 * own from its beginning to its end, under its context.
 *
 * - **A lane is one function's,** under its context: jobs of different functions never share
 *   one, even one after another (the human's ruling), so a row reads as one thing done again and
 *   again, and its name changes only as what that function is given does.
 * - **One rule gives a job its lane:** in the order they began, each takes the first lane of its
 *   function whose last job was over before it began. So two jobs alive at once are never in one
 *   lane, and a function has never more lanes than its jobs alive at once.
 * - **A lane is reused** by a job of its function that begins after the one before it ended: a
 *   context that delegates one thing again and again has one lane, not a row a job.
 * - Rejected: a lane a job, which a loop of delegates makes a hundred rows of; and one lane a
 *   function whatever is alive, which draws two calls of it, alive at once, on top of each other.
 * - A job whose record has not said what it runs yet is laid by the line of its `delegate`, which
 *   delegates one thing, until it does.
 * - **A lane's row is named here** (`laneKey`, `rowKey`): by its context and its place under it,
 *   the one key the rows, the line and the lines between lanes find it by.
 * - **A job is called by the function it runs,** as a context is and in the same words
 *   (`runsWords`): the session tells it with the job. Where it was delegated is said beside the
 *   name, never as it: two `delegate`s of one function are one thing run twice. Until its record
 *   says what it runs, a job is named by that line.
 */

import {
  type EventOf,
  type RanBy,
  ranOf,
  ranOfStanding,
  sameRan,
  streamOf,
  type Viewed,
} from '@istalang/ista/playground';
import { runsWords } from '../../../kit/words/names.ts';
import { siteWords } from '../../../kit/words/sites.ts';

/** From the column something began in to the one it ended in, which is none's while it lives. */
export interface Span {
  readonly from: number;
  readonly to: number;
}

/**
 * `spans` in lanes (the banner), each lane's of one function, as `runs` says, and in the order
 * they began; a function's lanes together, the functions in the order each first began. One still
 * alive ends at `Number.POSITIVE_INFINITY`: nothing begins after it.
 */
export function lanesOf<Of extends Span>(
  spans: readonly Of[],
  runs: (span: Of) => string,
): readonly (readonly Of[])[] {
  const byFunction = new Map<string, Of[][]>();
  for (const span of spans.toSorted((first, second) => first.from - second.from)) {
    const lanes = byFunction.get(runs(span)) ?? [];
    byFunction.set(runs(span), lanes);
    const free = lanes.find((lane) => (lane.at(-1)?.to ?? -1) < span.from);
    if (free === undefined) {
      lanes.push([span]);
    } else {
      free.push(span);
    }
  }
  return [...byFunction.values()].flat();
}

/** A job in its lane: who it is, how it stands, what it is called and the past columns it ran in. */
export interface JobLaid extends Span {
  readonly ran: RanBy;
  readonly standing: EventOf<'job'>;
  readonly words: string;
  /** The line of its `delegate`, in the page's words; none where the session knows none. */
  readonly delegatedAt: string | undefined;
  readonly columns: readonly number[];
}

/** Which jobs are drawn, and where: the columns a stream ran in, and the present's. */
interface JobsDrawn {
  readonly isDrawn: (job: EventOf<'job'>) => boolean;
  readonly columnsOf: (stream: string) => readonly number[];
  readonly now: number;
}

/**
 * The lanes of the jobs `context` delegated that `isDrawn` says are drawn, over the past columns
 * `columnsOf` says each stream ran in; `now` is the present's column, where a job that ran nothing
 * yet begins.
 */
export function jobLanes(
  context: string,
  viewed: Pick<Viewed, 'jobs' | 'build'>,
  { isDrawn, columnsOf, now }: JobsDrawn,
): readonly (readonly JobLaid[])[] {
  const jobs = [...viewed.jobs.values()].filter((job) => job.context === context && isDrawn(job));
  const laid = jobs.map((standing): JobLaid => {
    const ran = ranOfStanding(standing);
    const columns = columnsOf(streamOf(ran));
    const isAlive = standing.state === 'running' || standing.state === 'waiting';
    const delegatedAt =
      standing.delegatedAt && siteWords(standing.delegatedAt, viewed.build?.taken);
    return {
      ran,
      standing,
      words: runsWords(standing) ?? delegatedAt ?? `job ${standing.number + 1}`,
      delegatedAt,
      columns,
      from: columns[0] ?? now,
      to: isAlive ? Number.POSITIVE_INFINITY : (columns.at(-1) ?? now),
    };
  });
  return lanesOf(laid, ({ standing, delegatedAt }) => standing.function ?? delegatedAt ?? '');
}

/** The lanes of each context's jobs, by its name. */
export type Lanes = ReadonlyMap<string, readonly (readonly JobLaid[])[]>;

/** The key of the row of lane `lane` under `context` (`Track.node.key`). */
export const laneKey = (context: string, lane: number): string => `lane:${context}:${lane}`;

/** The key of the row `stream` is drawn on (`Track.node.key`): its own, or a job's lane's. */
export function rowKey(lanes: Lanes, stream: string): string {
  const ran = ranOf(stream);
  if (!('job' in ran)) {
    return stream;
  }
  const { context } = ran.job;
  const lane = lanes.get(context)?.findIndex((jobs) => jobs.some((job) => sameRan(job.ran, ran)));
  return lane === undefined || lane < 0 ? stream : laneKey(context, lane);
}
