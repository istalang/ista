/**
 * The timeline as drawn (docs/arch/playground.md, Pacing, The record): what happened in the order
 * it happened, one column a stretch, a track per start and context, then what is to come: the
 * answers held and the timers waiting.
 *
 * - **Order, not scale:** a run waits for days between events a second apart, so a column is a
 *   stretch some stream ran, labelled with its time, never a span of time drawn to scale.
 * - **Everything that happened stays:** the columns are the run's moments (src/playground/history/stretches.ts),
 *   which the session keeps whole, so a wait answered long ago is still on its track.
 * - **A column holds one mark:** how its stretch stopped (it awaited, returned, failed), drawn as
 *   a save where the context committed there. What set the stretch going is where its bar starts.
 * - **The line is where the page looks:** the present, or the position (view/history/position.ts), at its
 *   moment's column and, inside a stretch, as far along it as its step is.
 * - **A live function's line is one** over the awaits that took no time, as nearly all of its do, and
 *   breaks where it really waited: the run's clock moved, a person answered meanwhile, for whom
 *   the clock stays, or it awaited a context, whose work is on that context's track whatever the
 *   clock did. A context has a piece a stretch: between two it is saved, and rests.
 * - **A job's work is on its context's track** (the canvas, A job's work), drawn as live code, which
 *   it is: each attempt of a job a line of its own, between the context's saves.
 * - A pure reading of the view: the component only draws it.
 */

import {
  callAwaited,
  isPaused,
  type Moment,
  momentsOf,
  type Place,
  placeAt,
  placeGoing,
  type RanBy,
  ranOf,
  type Stretch,
  sameRan,
  scopeOf,
  stoodAtEnd,
  streamOf,
  stretchesOf,
  stretchOf,
  type TimerNamed,
  timersOf,
  trackOf,
  type Viewed,
} from '@istalang/ista/playground';
import { clockTime, dayAndTime, dayOf, monthDayAndTime, yearOf } from '../../kit/words/times.ts';
import { awaitedWords } from '../../view/awaited/awaited-words.ts';
import { stretchWords } from '../../view/history/moment-words.ts';
import { lookedAt } from '../../view/history/position.ts';
import type { PlacesHeld } from '../../view/pace/places-asked.ts';
import { type RanNode, ranTree } from '../../view/ran.ts';
import { isEnded } from '../../view/run.ts';
import { type Layout, laidOut, type PlaceRanked, type StretchesLaid } from './columns.ts';
import { columnOf, rankOf } from './seek.ts';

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

/** From the column `from` to the column `to`, both among them. */
interface Piece {
  readonly from: number;
  readonly to: number;
}

export interface Track {
  readonly node: RanNode;
  /** Whether the selection covers it. */
  readonly inScope: boolean;
  readonly isSelected: boolean;
  /** The columns its bar spans, and how far its dashed line to what is to come goes on. */
  readonly from: number;
  readonly to: number;
  readonly comingTo: number;
  /** The pieces of its line, each over the columns it ran in without a wait between. */
  readonly ran: readonly Piece[];
  readonly marks: readonly Mark[];
}

/** Where the line stands. */
interface LineAt {
  /** The column of the place looked at; of the present, the first of what is to come. */
  readonly column: number;
  /** From the left of the tracks, in pixels. */
  readonly left: number;
  /** The stream of the start or context whose track the place looked at is on; none for the present. */
  readonly stream: string | undefined;
  /** The place looked at; none for the present. */
  readonly place: Place | undefined;
}

export interface Timeline {
  /** A label over each column: its time, the day left out where it is the column before's. */
  readonly labels: readonly string[];
  readonly tracks: readonly Track[];
  /** The column of the present: past it is what is to come. */
  readonly now: number;
  /** Where each column and each place of what ran is drawn. */
  readonly layout: StretchesLaid;
  readonly line: LineAt;
}

interface Drawn {
  readonly ran: RanBy | undefined;
  readonly at: number;
  /** None for a stretch still running: its bar goes on to the present. */
  readonly mark: Omit<Mark, 'column'> | undefined;
}

/** The moments at which a person's answer let something run on. */
const personAnswers = ({ moments, calls }: Pick<Viewed, 'moments' | 'calls'>): readonly number[] =>
  moments.flatMap(({ moment, what }) => {
    const call = what.kind === 'answered' ? callAwaited(what.on) : undefined;
    return call !== undefined && calls.get(call)?.answerer?.kind === 'person' ? [moment] : [];
  });

/**
 * The pieces of a live function's line over the columns `ran` of `stretches` (the banner), the
 * moments `answers` those a person's answer was let through at.
 */
function livePieces(
  ran: readonly number[],
  stretches: readonly Stretch[],
  answers: readonly number[],
): readonly Piece[] {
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
      stopped.at === began.at &&
      !stopped.stood.waits.some(({ kind }) => kind === 'instance') &&
      !answers.some((answer) => answer > stopped.moment && answer <= began.moment);
    if (last !== undefined && goesOn) {
      pieces[pieces.length - 1] = { from: last.from, to: column };
    } else {
      pieces.push({ from: column, to: column });
    }
  }
  return pieces;
}

/**
 * The pieces of the line of the track of `node` over the columns `ran`, each with the stream that
 * ran it: a start's own as live code, a context's a piece a stretch, and each of its jobs' as live
 * code (the banner).
 */
function piecesOf(
  node: RanNode,
  ran: readonly { readonly column: number; readonly stream: string }[],
  stretches: readonly Stretch[],
  answers: readonly number[],
): readonly Piece[] {
  const own = streamOf(node.ran);
  const columnsOf = (stream: string) =>
    ran.filter((each) => each.stream === stream).map(({ column }) => column);
  const jobs = [...new Set(ran.map(({ stream }) => stream))].filter((stream) => stream !== own);
  const live = (stream: string) => livePieces(columnsOf(stream), stretches, answers);
  const pieces = node.isStart
    ? live(own)
    : columnsOf(own).map((column) => ({ from: column, to: column }));
  return [...pieces, ...jobs.flatMap(live)].toSorted((first, second) => first.from - second.from);
}

/** How a stretch's stop is marked; a context's await that saved is drawn as its save. */
const stopMarks: Partial<Record<Moment['what']['kind'], Mark['kind']>> = {
  awaited: 'await',
  returned: 'returned',
  failed: 'failed',
  unsettled: 'ended',
};

function markKind({ stop, saved }: Stretch): Mark['kind'] {
  const kind = stop && stopMarks[stop.what.kind];
  return kind === undefined || (kind === 'await' && saved !== undefined) ? 'save' : kind;
}

function past(viewed: Viewed, stretches: readonly Stretch[], year: number): Drawn[] {
  const awaited = awaitedWords(viewed);
  return stretches.map((stretch): Drawn => {
    const { stop, saved } = stretch;
    const last = momentsOf(stretch).at(-1);
    const at = last?.at ?? 0;
    const shown = saved ?? stop;
    return {
      ran: ranOf(stretch.stream),
      at,
      mark:
        shown === undefined
          ? undefined
          : {
              kind: markKind(stretch),
              words: `${stretchWords(stretch, awaited)}${saved === undefined ? '' : ', saved'}, ${dayAndTime(at, year)}`,
              press: { kind: 'lookAt', moment: shown.moment },
            },
    };
  });
}

function coming(viewed: Viewed, year: number): Drawn[] {
  const now = viewed.clock ?? 0;
  const held = (viewed.next?.held ?? []).flatMap((number): Drawn[] => {
    const call = viewed.calls.get(number);
    return call === undefined
      ? []
      : [
          {
            ran: call.by,
            at: now,
            mark: {
              kind: 'held',
              words: 'An answer, held. Let the next in order through',
              press: { kind: 'letThrough' },
            },
          },
        ];
  });
  const timers = timersOf(viewed, isEnded(viewed)).map(({ of, at, stands }): Drawn => {
    if (stands === 'due' && isPaused(viewed)) {
      return {
        ran: of,
        at,
        mark: {
          kind: 'held',
          words: 'A timer, due and held. Let the next in order through',
          press: { kind: 'letThrough' },
        },
      };
    }
    const when = dayAndTime(at, year);
    if (stands !== 'ahead') {
      // Nothing to press: over, it never goes off; due while playing, it is about to.
      const how = stands === 'missed' ? 'never went off' : 'about to go off';
      return {
        ran: of,
        at,
        mark: { kind: 'due', words: `Timer due ${when}, ${how}`, press: undefined },
      };
    }
    return {
      ran: of,
      at,
      mark: {
        kind: 'due',
        words: `Timer due ${when}. Move to it`,
        press: { kind: 'moveTo', timer: { of, at } },
      },
    };
  });
  return [...held, ...timers];
}

function labelsOf(times: readonly number[]): string[] {
  return times.map((time, at) => {
    const before = times[at - 1];
    return before !== undefined && dayOf(before) === dayOf(time)
      ? clockTime(time)
      : monthDayAndTime(time);
  });
}

/**
 * Where the line stands: at the place looked at, or at the present. One that is none of the places
 * drawn (a library's line come to by a step, no more stepped into) stands between those around it.
 */
function lineOf(viewed: Viewed, stretches: readonly Stretch[], layout: Layout): LineAt {
  const looked = lookedAt(viewed);
  const stretch = looked && stretchOf(stretches, looked.moment.moment);
  const column = looked === undefined ? -1 : columnOf(stretches, looked.moment.moment);
  const { left, mark } = layout.columns[column] ?? { left: layout.present, mark: layout.present };
  if (looked === undefined) {
    return { column: stretches.length, left, stream: undefined, place: undefined };
  }
  const { stream, moment } = looked.moment;
  const { step } = viewed.position ?? {};
  const place = placeAt(moment, step);
  if (stretch === undefined) {
    return { column, left: mark, stream, place };
  }
  const rank = rankOf(stretch, place);
  const its = layout.places.filter((each) => each.column === column);
  const there = its.find((each) => each.rank === rank)?.left;
  const before = its.findLast((each) => each.rank < rank)?.left ?? left;
  const after = its.find((each) => each.rank > rank)?.left ?? mark;
  const track = streamOf(trackOf(ranOf(stream)));
  return { column, left: there ?? (before + after) / 2, stream: track, place };
}

/** The places of `stretch`: those asked of the session, or until it answers where it was set going and stopped. */
function placesOf(stretch: Stretch, places: PlacesHeld): readonly PlaceRanked[] {
  const [first] = momentsOf(stretch);
  const held = first && places.get(first.moment)?.places;
  const going = placeGoing(stretch);
  const last = stretch.stop && stoodAtEnd(stretch);
  const all =
    held ?? [going, last].flatMap((each) => (each === undefined ? [] : [{ moment: each.moment }]));
  return all.map((place) => ({ place, rank: rankOf(stretch, place) }));
}

/**
 * The timeline of `viewed`, as it is looked at, over the `places` held of its run; `hideReturned`
 * leaves out the tracks of what returned.
 */
export function timelineOf(viewed: Viewed, places: PlacesHeld, hideReturned: boolean): Timeline {
  const nodes = ranTree(viewed, hideReturned, viewed.selection);
  const year = yearOf(viewed.clock ?? 0);
  const stretches = stretchesOf(viewed.moments);
  const before = past(viewed, stretches, year);
  const drawn = [...before, ...coming(viewed, year)];
  const now = before.length;
  const laid = laidOut(
    stretches.map((stretch) => placesOf(stretch, places)),
    drawn.length - now,
    viewed.moments.length - 1,
  );
  const layout = { ...laid, stretches };
  const scope = scopeOf(viewed);
  const answers = personAnswers(viewed);
  const tracks = nodes.map((node): Track => {
    const mine = drawn
      .map((each, column) => ({ ...each, column }))
      .filter((each) => each.ran !== undefined && sameRan(trackOf(each.ran), node.ran));
    const ran = mine.flatMap(({ column }) => (column < now ? [column] : []));
    const streams = ran.map((column) => ({ column, stream: stretches[column]?.stream ?? '' }));
    const { state } = node.standing;
    const isLive = state === 'running' || state === 'waiting' || state === 'resting';
    return {
      node,
      inScope: scope(node.ran),
      isSelected: viewed.selection !== undefined && sameRan(node.ran, trackOf(viewed.selection)),
      from: ran[0] ?? now,
      to: isLive ? now : (ran.at(-1) ?? now),
      comingTo: Math.max(now, ...mine.map(({ column }) => column)),
      ran: piecesOf(node, streams, stretches, answers),
      marks: mine.flatMap(({ mark, column }) =>
        mark === undefined ? [] : [{ ...mark, column, words: `${node.words}: ${mark.words}` }],
      ),
    };
  });
  return {
    labels: labelsOf(drawn.map(({ at }) => at)),
    tracks,
    now,
    layout,
    line: lineOf(viewed, stretches, layout),
  };
}
