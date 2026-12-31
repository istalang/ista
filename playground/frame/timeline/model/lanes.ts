/**
 * The lanes a context's delegated jobs are drawn in (rows.ts): each job a line of its
 * own from its beginning to its end, under its context.
 *
 * - **One rule gives a job its lane:** in the order they began, each takes the first lane whose
 *   last job was over before it began. So two jobs alive at once are never in one lane, and there
 *   are never more lanes than the most jobs alive at once.
 * - **A lane is reused** by a job that begins after the one before it ended: a context that
 *   delegates one thing after another has one lane, not a row a job.
 * - Rejected: a lane a job, which a loop of delegates makes a hundred rows of; and a lane by what
 *   was delegated, which draws two calls of one function, alive at once, on top of each other.
 * - **A job is called by what was delegated,** as far as the page is told it: the call it made
 *   from its `delegate`'s own line, as Calls names that call (a `delegate` of an extern is that
 *   call and nothing else); else the line of its `delegate`, the person's own that led to it (a
 *   job that has made no call yet, a library's job under a line of theirs, a block of lines).
 *   Rejected: the function of the job's own code, a block of the function that delegated it for
 *   every `delegate` in it; and the text after `delegate`, which no page holds without asking
 *   for the file.
 */

import {
  type EventOf,
  type RanBy,
  sameRan,
  streamOf,
  type Viewed,
} from '@istalang/ista/playground';
import { siteWords } from '../../../kit/words/sites.ts';
import { callWords } from '../../../view/run.ts';

/** From the column something began in to the one it ended in, which is none's while it lives. */
export interface Span {
  readonly from: number;
  readonly to: number;
}

/**
 * `spans` in lanes (the banner), each lane's in the order they began. One still alive ends at
 * `Number.POSITIVE_INFINITY`: nothing begins after it.
 */
export function lanesOf<Of extends Span>(spans: readonly Of[]): readonly (readonly Of[])[] {
  const lanes: Of[][] = [];
  for (const span of spans.toSorted((first, second) => first.from - second.from)) {
    const free = lanes.find((lane) => (lane.at(-1)?.to ?? -1) < span.from);
    if (free === undefined) {
      lanes.push([span]);
    } else {
      free.push(span);
    }
  }
  return lanes;
}

/** A job in its lane: who it is, how it stands, what it is called and the past columns it ran in. */
export interface JobLaid extends Span {
  readonly ran: RanBy;
  readonly standing: EventOf<'job'>;
  readonly words: string;
  readonly columns: readonly number[];
}

/** `job` in the page's words (the banner). */
function jobWords(job: EventOf<'job'>, { calls, build }: Pick<Viewed, 'calls' | 'build'>): string {
  const { context, number, attempt, delegatedAt: at } = job;
  if (at === undefined) {
    return `job ${number + 1}`;
  }
  const ran = { job: { context, number, attempt } };
  const made = [...calls.values()].find(
    ({ by, site }) =>
      !('standIn' in by) && sameRan(by, ran) && site?.module === at.module && site.line === at.line,
  );
  return made === undefined ? siteWords(at, build?.taken) : callWords(made);
}

/**
 * The lanes of the jobs `context` delegated, over the past columns `columnsOf` says each stream
 * ran in; `now` is the present's column, where a job that ran nothing yet begins.
 */
export function jobLanes(
  context: string,
  viewed: Pick<Viewed, 'jobs' | 'calls' | 'build'>,
  columnsOf: (stream: string) => readonly number[],
  now: number,
): readonly (readonly JobLaid[])[] {
  const jobs = [...viewed.jobs.values()].filter((job) => job.context === context);
  return lanesOf(
    jobs.map((standing): JobLaid => {
      const ran = { job: { context, number: standing.number, attempt: standing.attempt } };
      const columns = columnsOf(streamOf(ran));
      const isAlive = standing.state === 'running' || standing.state === 'waiting';
      return {
        ran,
        standing,
        words: jobWords(standing, viewed),
        columns,
        from: columns[0] ?? now,
        to: isAlive ? Number.POSITIVE_INFINITY : (columns.at(-1) ?? now),
      };
    }),
  );
}
