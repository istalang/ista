/**
 * The timeline's rows (timeline-model.ts): a start's, a context's own, and under a context the
 * lanes of its jobs (lanes.ts), each with the pieces of its line and the marks on it.
 *
 * - **A live function's line is one** over the awaits that took no time, as nearly all of its do, and
 *   breaks where it really waited: the run's clock moved, a person answered meanwhile, for whom
 *   the clock stays, or it awaited a context, whose work is on that context's track whatever the
 *   clock did. A context has a piece a stretch: between two it is saved, and rests.
 * - **A wait for what is not drawn is no break** (rows-shown.ts), a start's and a context's
 *   alike: where a stop is itself in a hidden path (a wait inside code a line called), or all it
 *   awaited is contexts and jobs with no track, that work has no track to be on, so the line
 *   goes on over it whatever the clock did, as over a call it made.
 * - **A job's work is in a lane under its context** (the canvas, A job's work), drawn as live
 *   code, which it is: one line from the job's beginning to its end, its stops marks on it. The
 *   context's own row keeps its durable stretches and its saves alone. A lane is named by the
 *   job in it where the page looks, by what it runs, and a press on its name selects that job.
 */

import {
  type Awaited,
  callAwaited,
  type EventOf,
  type Moment,
  momentsOf,
  type RanBy,
  ranOf,
  ranOfStanding,
  type Stretch,
  sameRan,
  scopeOf,
  streamOf,
  type TimerNamed,
  type Viewed,
} from '@istalang/ista/playground';
import type { RanNode } from '../../../view/ran.ts';
import { type JobLaid, jobLanes } from './lanes.ts';
import type { RowsShown } from './rows-shown.ts';

/** What a press on a mark does. */
export type MarkPress =
  /** Looks at the moment: the page stands there, as it was then. */
  | { readonly kind: 'lookAt'; readonly moment: number }
  /** A held one: the next in order is let through, whichever it is. */
  | { readonly kind: 'letThrough' }
  | { readonly kind: 'moveTo'; readonly timer: TimerNamed };

export interface Mark {
  readonly column: number;
  readonly kind: 'save' | 'await' | 'returned' | 'failed' | 'ended' | 'due' | 'held';
  /** What it is, for a reader and a pointer alike. */
  readonly words: string;
  /** None where a press can do nothing: a timer of a run that is over. */
  readonly press: MarkPress | undefined;
}

/** What a column holds, before it is a row's: whose it is and its mark. */
export interface ColumnDrawn {
  readonly ran: RanBy | undefined;
  readonly column: number;
  /** None for a stretch still running: its bar goes on to the present. */
  readonly mark: Omit<Mark, 'column'> | undefined;
}

/** From the column `from` to the column `to`, both among them. */
interface Piece {
  readonly from: number;
  readonly to: number;
}

/** Whose row a track is: a start's, a context's, or a lane's of a context's jobs, as the job named. */
interface TrackNode extends Omit<RanNode, 'standing'> {
  /** What tells its row from every other: its stream, or its lane. */
  readonly key: string;
  readonly standing: EventOf<'start' | 'context' | 'job'>;
  /** Live code, which commits nothing: a start, or a lane of jobs. */
  readonly isLive: boolean;
  /** A lane's: the line its job named was delegated at, in the page's words. */
  readonly delegatedAt?: string;
}

export interface Track {
  readonly node: TrackNode;
  /** Whether the selection covers it. */
  readonly inScope: boolean;
  readonly isSelected: boolean;
  /** The columns it lived through, a lane's a piece a job; the present's where it still lives. */
  readonly lived: readonly Piece[];
  /** How far its dashed line to what is to come goes on. */
  readonly comingTo: number;
  /** The pieces of its line, each over the columns it ran in without a wait between. */
  readonly ran: readonly Piece[];
  readonly marks: readonly Mark[];
}

/** The lanes of each context's jobs, by its name. */
export type Lanes = ReadonlyMap<string, readonly (readonly JobLaid[])[]>;

/** What the rows are read off. */
export interface RowsRead extends Pick<RowsShown, 'isDrawn' | 'isStopDrawn'> {
  readonly viewed: Viewed;
  readonly stretches: readonly Stretch[];
  /** The column of the present. */
  readonly now: number;
  /** The column the page looks at. */
  readonly looked: number;
  /** Whether a lane whose jobs all returned is left out. */
  readonly hideReturned: boolean;
  readonly drawn: readonly ColumnDrawn[];
}

const columnsOf = (stretches: readonly Stretch[], stream: string): readonly number[] =>
  stretches.flatMap((stretch, column) => (stretch.stream === stream ? [column] : []));

/** The key of the row of lane `lane` under `context` (`Track.node.key`). */
export const laneKey = (context: string, lane: number): string => `lane:${context}:${lane}`;

/** The lanes under each context of those `shown`, `now` the present's column. */
export const lanesUnder = (
  { nodes, isJobDrawn }: RowsShown,
  viewed: Viewed,
  stretches: readonly Stretch[],
  now: number,
): Lanes =>
  new Map(
    nodes.flatMap(({ ran }) =>
      'context' in ran
        ? [
            [
              ran.context,
              jobLanes(ran.context, viewed, {
                isDrawn: isJobDrawn,
                columnsOf: (stream) => columnsOf(stretches, stream),
                now,
              }),
            ] as const,
          ]
        : [],
    ),
  );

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

/** The moments at which a person's answer let something run on. */
const personAnswers = ({ moments, calls }: Pick<Viewed, 'moments' | 'calls'>): readonly number[] =>
  moments.flatMap(({ moment, what }) => {
    const call = what.kind === 'answered' ? callAwaited(what.on) : undefined;
    return call !== undefined && calls.get(call)?.answerer?.kind === 'person' ? [moment] : [];
  });

/** The streams whose work `wait` is for: a context's, a job's every attempt; none for a timer or a call. */
export function streamsAwaited(wait: Awaited, { jobs }: Pick<Viewed, 'jobs'>): readonly string[] {
  if (wait.kind === 'instance') {
    return [streamOf({ context: wait.instance })];
  }
  const { context, number } = (wait.kind === 'job' ? wait.job : undefined) ?? {};
  return [...jobs.values()]
    .filter((job) => job.context === context && job.number === number)
    .map((job) => streamOf(ranOfStanding(job)));
}

/** Whether all `stopped` awaited is contexts and jobs with no track: `isDrawn` says of each stream. */
function awaitedUndrawn(
  { stood }: Moment,
  { viewed, isDrawn }: Pick<RowsRead, 'viewed' | 'isDrawn'>,
): boolean {
  const awaited = stood.waits.map((wait) => streamsAwaited(wait, viewed));
  return (
    awaited.length > 0 && awaited.every((streams) => streams.length > 0 && !streams.some(isDrawn))
  );
}

/**
 * The pieces of a line over the columns `ran` of `stretches` (the banner): a live function's,
 * the moments `answers` those a person's answer was let through at, or with none given a
 * context's own, which rests between any two stretches but over a wait for what is not drawn.
 */
function piecesOf(
  ran: readonly number[],
  read: Pick<RowsRead, 'stretches' | 'isDrawn' | 'isStopDrawn' | 'viewed'>,
  answers?: readonly number[],
): readonly Piece[] {
  const { stretches } = read;
  const pieces: Piece[] = [];
  const momentsAt = (column: number) => {
    const stretch = stretches[column];
    return stretch === undefined ? [] : momentsOf(stretch);
  };
  for (const column of ran) {
    const last = pieces.at(-1);
    const stopped = last && momentsAt(last.to).at(-1);
    const [began] = momentsAt(column);
    const goesOn =
      stopped !== undefined &&
      began !== undefined &&
      (!read.isStopDrawn(stopped) ||
        awaitedUndrawn(stopped, read) ||
        (answers !== undefined &&
          stopped.at === began.at &&
          !stopped.stood.waits.some(({ kind }) => kind === 'instance') &&
          !answers.some((answer) => answer > stopped.moment && answer <= began.moment)));
    if (last !== undefined && goesOn) {
      pieces[pieces.length - 1] = { from: last.from, to: column };
    } else {
      pieces.push({ from: column, to: column });
    }
  }
  return pieces;
}

/** The marks of `ran` among what is `drawn`, each said with `words`, whose it is. */
const marksOf = (drawn: readonly ColumnDrawn[], ran: RanBy, words: string): Mark[] =>
  drawn.flatMap(({ mark, column, ran: by }) =>
    mark === undefined || !sameRan(by, ran)
      ? []
      : [{ ...mark, column, words: `${words}: ${mark.words}` }],
  );

const comingTo = (now: number, marks: readonly Mark[]): number =>
  Math.max(now, ...marks.map(({ column }) => column));

/** The row of a start or of a context's own code. */
function ownTrack(node: RanNode, read: RowsRead): Track {
  const { viewed, stretches, now, drawn } = read;
  const key = streamOf(node.ran);
  const ran = columnsOf(stretches, key);
  const { state } = node.standing;
  const isAlive = state === 'running' || state === 'waiting' || state === 'resting';
  const marks = marksOf(drawn, node.ran, node.words);
  return {
    node: { ...node, key, isLive: node.isStart },
    inScope: scopeOf(viewed)(node.ran),
    isSelected: sameRan(node.ran, viewed.selection),
    lived: [{ from: ran[0] ?? now, to: isAlive ? now : (ran.at(-1) ?? now) }],
    comingTo: comingTo(now, marks),
    ran: piecesOf(ran, read, node.isStart ? personAnswers(viewed) : undefined),
    marks,
  };
}

/** The row of `lane` under the context of `under`; none for one left out (`RowsRead.hideReturned`). */
function laneTrack(
  under: RanNode,
  lane: readonly JobLaid[],
  key: string,
  { viewed, now, looked, hideReturned, drawn }: RowsRead,
): Track | undefined {
  const { selection } = viewed;
  const isKept = lane.some(
    (job) => job.standing.state !== 'returned' || sameRan(job.ran, selection),
  );
  // Named by the job in it where the page looks: the last begun by then.
  const named = lane.findLast(({ from }) => from <= looked) ?? lane[0];
  if (named === undefined || (hideReturned && !isKept)) {
    return undefined;
  }
  const marks = lane.flatMap((job) => marksOf(drawn, job.ran, job.words));
  const { ran, words, standing } = named;
  return {
    node: {
      ran,
      words,
      standing,
      key,
      isStart: false,
      isLive: true,
      depth: under.depth + 1,
      ...(named.delegatedAt === undefined ? {} : { delegatedAt: named.delegatedAt }),
    },
    inScope: scopeOf(viewed)(ran),
    isSelected: lane.some((job) => sameRan(job.ran, selection)),
    lived: lane.map(({ from, to }) => ({ from, to: Math.min(to, now) })),
    comingTo: comingTo(now, marks),
    ran: lane.flatMap(({ columns }) => {
      const [from] = columns;
      return from === undefined ? [] : [{ from, to: columns.at(-1) ?? from }];
    }),
    marks,
  };
}

/** The rows of `nodes` in order, each context's lanes right under its own. */
export const tracksOf = (nodes: readonly RanNode[], lanes: Lanes, read: RowsRead): Track[] =>
  nodes.flatMap((node) => {
    const context = 'context' in node.ran ? node.ran.context : undefined;
    const under =
      context === undefined
        ? []
        : (lanes.get(context) ?? []).flatMap(
            (lane, at) => laneTrack(node, lane, laneKey(context, at), read) ?? [],
          );
    return [ownTrack(node, read), ...under];
  });
