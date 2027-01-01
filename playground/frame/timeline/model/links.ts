/**
 * The lines that tie a lane to the one whose code started it (the canvas, Timeline: who started a
 * lane), read off the rows drawn (rows.ts): a context's to what made it, a job's to its context,
 * and back from where it ended to where that one went on with its result.
 *
 * - **Who made a lane is told, never worked out:** a context says what made it, a start, a
 *   context that spawned it or the very job whose live code did (`EventOf<'context'>.parent`), and a job is delegated by its
 *   context's own code. So of two jobs of one context alive at once, each has what it made.
 * - **Tied at a column, never a step:** a column is a stretch and holds one mark, so the line
 *   leaves its maker at the mark of the last stretch the maker ran before the lane began.
 * - **Where a lane begins is the rows' to say** (`Track.lived`, `JobLaid.from`): its first
 *   stretch drawn, or the present for one that has none yet.
 * - **The nearest row drawn** (`tiedTo`): where the maker has no stretch drawn before the lane
 *   began (a path hides its work, or Hide returned its lane), the line goes up to the maker's
 *   maker, and so on. Only which row is chosen differs; the line is the same.
 * - **Back only to what went on with the result:** a stretch of the maker's track that an answer
 *   of the lane's set going (`MomentWhat.answered`), from the lane's end before it. A maker that
 *   has not gone on, or never awaits it, has no line back; nor has what awaits a lane it did not
 *   start. Nor a result ready before it was awaited (the lead's ruling): that await stands on
 *   nothing, so no answer is told, and the tracks cannot tell it from one never awaited. Nor a
 *   lane whose maker is not drawn: the row it is tied to in its place never awaited it, and a
 *   line back would say it went on with a result it never had.
 * - **A line goes over a row it passes** that lives there (`over`): the row is drawn with a gap,
 *   so a line that touches a row belongs to it.
 * - **Started on its own, no line:** a context no code made has no maker.
 *
 * Rejected: the step that made a lane told by the session. A column is the finest the tracks draw
 * a stretch at but for the place looked at, so a step would be rounded to the same mark.
 * Rejected: the maker taken as the last of its track to run before the lane began, a context's
 * parent then told by its track alone. Two jobs of one context alive at once each make a context,
 * and the one that ran last had both.
 */

import {
  type RanBy,
  ranOf,
  type Stretch,
  sameTrack,
  streamOf,
  trackOf,
  type Viewed,
} from '@istalang/ista/playground';
import { type Lanes, laneKey } from './lanes.ts';
import { streamsAwaited, type Track } from './rows.ts';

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
  readonly viewed: Pick<Viewed, 'contexts' | 'jobs'>;
  /** The stretches with a column, in their order. */
  readonly stretches: readonly Stretch[];
  readonly lanes: Lanes;
  readonly tracks: readonly Track[];
}

/** What made `ran`: a job's context, a context's maker; none for a start, or a context started on its own. */
const makerOf = (ran: RanBy, { contexts }: Pick<Viewed, 'contexts'>): RanBy | undefined => {
  if ('job' in ran) {
    return trackOf(ran);
  }
  return 'context' in ran ? contexts.get(ran.context)?.parent : undefined;
};

/**
 * What `ran` is tied to (the banner): what `drawnOf` gives of its maker, or where that is none of
 * its maker's maker, and so on up; `maker` says each one's.
 */
export function tiedTo<Of>(
  ran: RanBy,
  drawnOf: (by: RanBy) => Of | undefined,
  maker: (of: RanBy) => RanBy | undefined,
): Of | undefined {
  const seen = new Set<string>();
  for (let by = maker(ran); by !== undefined; by = maker(by)) {
    const stream = streamOf(by);
    // A program's contexts make no ring; a run told in pieces may seem to for a while.
    if (seen.has(stream)) {
      return undefined;
    }
    seen.add(stream);
    const drawn = drawnOf(by);
    if (drawn !== undefined) {
      return drawn;
    }
  }
  return undefined;
}

const ends: ReadonlySet<string> = new Set(['returned', 'failed']);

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

/** Where each thing drawn begins, by its stream: a row's own (a start's, a context's), and each job of a lane. */
function begun(tracks: readonly Track[], lanes: Lanes): ReadonlyMap<string, RowAt> {
  const rows = new Map(tracks.map(({ node }, row) => [node.key, row]));
  const own = tracks.flatMap(({ node, lived }, row): (readonly [string, RowAt])[] => {
    const [first] = lived;
    return node.key !== streamOf(node.ran) || first === undefined
      ? []
      : [[node.key, { row, column: first.from }]];
  });
  const jobs = [...lanes].flatMap(([context, under]) =>
    under.flatMap((lane, at) => {
      const row = rows.get(laneKey(context, at));
      return row === undefined
        ? []
        : lane.map((job) => [streamOf(job.ran), { row, column: job.from }] as const);
    }),
  );
  return new Map([...own, ...jobs]);
}

/** The columns each stream ran in, in order. */
function columnsBy(stretches: readonly Stretch[]): ReadonlyMap<string, readonly number[]> {
  const columns = new Map<string, number[]>();
  for (const [column, { stream }] of stretches.entries()) {
    const its = columns.get(stream) ?? [];
    its.push(column);
    columns.set(stream, its);
  }
  return columns;
}

/** The lines of the rows `read` (the banner), those a lane began by before those it ended by. */
export function linksOf({ viewed, stretches, lanes, tracks }: LinksRead): readonly LaneLink[] {
  const begins = begun(tracks, lanes);
  const columns = columnsBy(stretches);
  const link = (kind: LaneLink['kind'], lane: RowAt, parent: RowAt): readonly LaneLink[] =>
    lane.row === parent.row
      ? []
      : [
          {
            kind,
            lane,
            parent,
            over: rowsOver(tracks, [lane.row, parent.row], parent.column, kind === 'returned'),
            inScope: tracks[parent.row]?.inScope ?? false,
          },
        ];
  /** The last column `stream` ran in before `column`, of those `isOne` says; none where it has no row. */
  const lastOf = (stream: string, column: number, isOne: (at: number) => boolean = () => true) => {
    const row = begins.get(stream)?.row;
    const last = (columns.get(stream) ?? []).findLast((at) => at < column && isOne(at));
    return row === undefined || last === undefined ? undefined : { row, column: last };
  };
  const maker = (ran: RanBy) => makerOf(ran, viewed);
  const started = [...begins].flatMap(([stream, lane]) => {
    const by = tiedTo(ranOf(stream), (of) => lastOf(streamOf(of), lane.column), maker);
    return by === undefined ? [] : link('started', lane, by);
  });
  const isEnd = (column: number) => ends.has(stretches[column]?.stop?.what.kind ?? '');
  const returned = stretches.flatMap(({ stream, going }, column) => {
    const row = begins.get(stream)?.row;
    if (row === undefined) {
      return [];
    }
    const on = ranOf(stream);
    return going.flatMap(({ what }) => {
      const awaited = what.kind === 'answered' ? streamsAwaited(what.on, viewed) : [];
      const ended = awaited
        .flatMap((each) => lastOf(each, column, isEnd) ?? [])
        .reduce<RowAt | undefined>(
          (last, each) => (last === undefined || each.column > last.column ? each : last),
          undefined,
        );
      const by = ended && maker(ranOf(stretches[ended.column]?.stream ?? stream));
      return ended === undefined || by === undefined || !sameTrack(by, on)
        ? []
        : link('returned', ended, { row, column });
    });
  });
  return [...started, ...returned];
}
