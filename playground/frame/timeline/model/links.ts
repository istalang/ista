/**
 * The lines that tie a lane to the one whose code started it (the canvas, Timeline: who started a
 * lane), read off the rows drawn (rows.ts): a context's to what made it, a job's to its context,
 * and back from where it ended to where that one went on with its result.
 *
 * - **Tied at a column, never a step:** a column is a stretch and holds one mark, so the line
 *   leaves its parent at the mark of the last stretch the parent ran before the lane began. That
 *   stretch is the one that started it: a lane begins in the turn after its maker's.
 * - **A context's maker is told by its track alone** (`EventOf<'context'>.parent`), so of a
 *   context and its jobs the row is the one that ran last before the lane began. A job is
 *   delegated by its context's own code, never by another job of it, so its line leaves that row.
 * - **The nearest row drawn** (`tiedTo`): where the maker has no stretch drawn before the lane
 *   began (a path hides its work, or Hide returned its lane), the line goes up to the maker's
 *   maker, and so on. Only which row is chosen differs; the line is the same.
 * - **Back only to what went on with the result:** a stretch of the maker's track that an answer
 *   of the lane's set going (`MomentWhat.answered`), from the lane's end before it. A maker that
 *   has not gone on, or never awaits it, has no line back; nor has what awaits a lane it did not
 *   start.
 * - **A line goes over a row it passes** that lives there (`over`): the row is drawn with a gap,
 *   so a line that touches a row belongs to it.
 * - **Started on its own, no line:** a context no code made has no maker.
 *
 * Rejected: the step that made a lane told by the session. A column is the finest the tracks draw
 * a stretch at but for the place looked at, so a step would be rounded to the same mark.
 */

import {
  type Awaited,
  type RanBy,
  ranOf,
  type Stretch,
  sameRan,
  streamOf,
  trackOf,
  type Viewed,
} from '@istalang/ista/playground';
import { type Lanes, rowKey, type Track } from './rows.ts';

/** A row of the tracks, by its place among them, at a column. */
interface RowAt {
  readonly row: number;
  readonly column: number;
}

export interface LaneLink {
  /** `started`: from the maker's mark to where the lane begins. `returned`: from the lane's end to where the maker goes on. */
  readonly kind: 'started' | 'returned';
  readonly lane: RowAt;
  /** The row it is tied to: at the stretch that started the lane, or the one that went on with its result. */
  readonly parent: RowAt;
  /** The rows it goes over, each drawn with a gap under it. */
  readonly over: readonly number[];
  /** Whether the row it is tied to is in the selection: the line has its colour. */
  readonly inScope: boolean;
}

/** What the lines are read off. */
export interface LinksRead {
  readonly viewed: Pick<Viewed, 'contexts'>;
  /** The stretches with a column, in their order. */
  readonly stretches: readonly Stretch[];
  readonly lanes: Lanes;
  readonly tracks: readonly Track[];
  /** The column of the present, where a lane that ran nothing yet begins. */
  readonly now: number;
}

/** A stretch drawn: its column, whose it is and the row it is on. */
interface Drawn {
  readonly column: number;
  readonly stretch: Stretch;
  readonly ran: RanBy;
  /** None where its row is left out. */
  readonly row: number | undefined;
}

/** What made `ran`, by its track: a job's context, a context's maker; none for a start, or a context started on its own. */
const makerOf = (ran: RanBy, { contexts }: Pick<Viewed, 'contexts'>): RanBy | undefined => {
  if ('job' in ran) {
    return { context: ran.job.context };
  }
  return 'context' in ran ? contexts.get(ran.context)?.parent : undefined;
};

/**
 * The stretch `ran` is tied to (the banner): the last of `before` that its maker's track ran and
 * that has a row, or where it has none its maker's, and so on up; `makerOf` says each one's maker.
 * A job is tied to its context's own stretches alone.
 */
export function tiedTo<Of extends { readonly ran: RanBy; readonly row: number | undefined }>(
  ran: RanBy,
  before: readonly Of[],
  maker: (of: RanBy) => RanBy | undefined,
): Of | undefined {
  const own = 'job' in ran;
  const seen = new Set<string>();
  for (let by = maker(ran); by !== undefined; by = maker(by)) {
    const track = streamOf(trackOf(by));
    // A program's contexts make no ring; a run told in pieces may seem to for a while.
    if (seen.has(track)) {
      return undefined;
    }
    seen.add(track);
    const isOwn = seen.size === 1 && own;
    const last = before.findLast(
      (each) =>
        each.row !== undefined &&
        (isOwn ? sameRan(each.ran, by) : streamOf(trackOf(each.ran)) === track),
    );
    if (last !== undefined) {
      return last;
    }
  }
  return undefined;
}

const ends: ReadonlySet<string> = new Set(['returned', 'failed']);

/** Whether `wait` is for the work of `ran`: a context's end, or a job's, whichever attempt. */
function awaits(wait: Awaited, ran: RanBy): boolean {
  if (wait.kind === 'instance') {
    return 'context' in ran && ran.context === wait.instance;
  }
  return (
    wait.kind === 'job' &&
    'job' in ran &&
    wait.job?.context === ran.job.context &&
    wait.job.number === ran.job.number
  );
}

/** The rows strictly between two, that live at `column`: at its mark, or with `atLeft` where it begins. */
function rowsOver(
  tracks: readonly Track[],
  [first, second]: readonly [number, number],
  column: number,
  atLeft: boolean,
): readonly number[] {
  const lives = ({ lived }: Track) =>
    lived.some(({ from, to }) =>
      atLeft ? from < column && column <= to : from <= column && column < to,
    );
  const [top, bottom] = [Math.min(first, second), Math.max(first, second)];
  return tracks.flatMap((track, row) => (row > top && row < bottom && lives(track) ? [row] : []));
}

/** The lines of the rows `read` (the banner), those a lane began by before those it ended by. */
export function linksOf({ viewed, stretches, lanes, tracks, now }: LinksRead): readonly LaneLink[] {
  const rows = new Map(tracks.map(({ node }, row) => [node.key, row]));
  const rowOf = (stream: string) => rows.get(rowKey(lanes, stream));
  const drawn = stretches.map(
    (stretch, column): Drawn => ({
      column,
      stretch,
      ran: ranOf(stretch.stream),
      row: rowOf(stretch.stream),
    }),
  );
  const maker = (ran: RanBy) => makerOf(ran, viewed);
  const link = (kind: LaneLink['kind'], lane: RowAt, parent: RowAt): LaneLink => ({
    kind,
    lane,
    parent,
    over: rowsOver(tracks, [lane.row, parent.row], parent.column, kind === 'returned'),
    inScope: tracks[parent.row]?.inScope ?? false,
  });
  /** Where each lane begins: its first stretch, or the present for one that ran nothing yet. */
  const begun = new Map<string, RowAt>();
  for (const { stretch, column, row } of drawn) {
    if (row !== undefined && !begun.has(stretch.stream)) {
      begun.set(stretch.stream, { row, column });
    }
  }
  for (const job of [...lanes.values()].flat(2)) {
    const stream = streamOf(job.ran);
    const row = rowOf(stream);
    if (row !== undefined && !begun.has(stream)) {
      begun.set(stream, { row, column: now });
    }
  }
  const started = [...begun].flatMap(([stream, lane]) => {
    const by = tiedTo(ranOf(stream), drawn.slice(0, lane.column), maker);
    return by?.row === undefined || by.row === lane.row
      ? []
      : [link('started', lane, { row: by.row, column: by.column })];
  });
  const returned = drawn.flatMap((on) => {
    const { row } = on;
    if (row === undefined) {
      return [];
    }
    const answered = on.stretch.going.flatMap(({ what }) =>
      what.kind === 'answered' ? [what.on] : [],
    );
    const before = drawn.slice(0, on.column);
    return answered.flatMap((wait) => {
      const ended = before.findLast(
        ({ ran, stretch }) =>
          awaits(wait, ran) && stretch.stop !== undefined && ends.has(stretch.stop.what.kind),
      );
      const by = ended && maker(ended.ran);
      const isMakers = by !== undefined && sameRan(trackOf(by), trackOf(on.ran));
      return ended?.row === undefined || !isMakers || ended.row === row
        ? []
        : [link('returned', { row: ended.row, column: ended.column }, { row, column: on.column })];
    });
  });
  return [...started, ...returned];
}
