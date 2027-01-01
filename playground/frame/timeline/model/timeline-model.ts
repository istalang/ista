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
 * - **A row a start, a context and a lane of a context's jobs** (rows.ts), each with its line,
 *   and tied to the row whose code started it (links.ts).
 * - **Only what the person asked to see** (rows-shown.ts): what a path hides has no row and no
 *   column, here or to come, so every place drawn is one the keys and a drag alike come to.
 * - A pure reading of the view: the component only draws it.
 */

import {
  type Moment,
  momentsOf,
  type Place,
  placeAt,
  placeGoing,
  ranOf,
  type Stretch,
  stoodAtEnd,
  streamOf,
  stretchesOf,
  stretchOf,
  timersOf,
  timersPass,
  type Viewed,
} from '@istalang/ista/playground';
import { clockTime, dayAndTime, dayOf, monthDayAndTime, yearOf } from '../../../kit/words/times.ts';
import { awaitedWords } from '../../../view/awaited/awaited-words.ts';
import { stretchWords } from '../../../view/history/moment-words.ts';
import { lookedAt } from '../../../view/history/position.ts';
import type { PlacesHeld } from '../../../view/pace/places-asked.ts';
import {
  type LabelPlaced,
  type Layout,
  labelsPlaced,
  laidOut,
  type PlaceRanked,
  type StretchesLaid,
} from './columns.ts';
import { rowKey } from './lanes.ts';
import { type LaneLink, linksOf } from './links.ts';
import { columnOf, rankOf } from './place-order.ts';
import { type ColumnDrawn, lanesUnder, type Mark, type Track, tracksOf } from './rows.ts';
import { type RowsShown, rowsShown, type Shows } from './rows-shown.ts';

/** Where the line stands. */
interface LineAt {
  /** The column of the place looked at; of the present, the first of what is to come. */
  readonly column: number;
  /** From the left of the tracks, in pixels. */
  readonly left: number;
  /** The row the place looked at is on, by its key (`Track.node.key`); none for the present. */
  readonly stream: string | undefined;
  /** The place looked at; none for the present. */
  readonly place: Place | undefined;
}

export interface Timeline {
  /** A label over each column: its time, the day left out where it is the column before's. */
  readonly labels: readonly string[];
  /**
   * The times the ruler writes: of the columns with room for one (columns.ts `labelsPlaced`), the
   * day left out where it is that of the time written before.
   */
  readonly ruler: readonly (LabelPlaced & { readonly words: string })[];
  readonly tracks: readonly Track[];
  /** The lines from a lane to the one that started it, and back (links.ts). */
  readonly links: readonly LaneLink[];
  /** The column of the present: past it is what is to come. */
  readonly now: number;
  /** Where each column and each place of what ran is drawn. */
  readonly layout: StretchesLaid;
  readonly line: LineAt;
  /** Why it has no track though something ran (`RowsShown.leftOut`). */
  readonly leftOut: RowsShown['leftOut'];
}

/** A column's time and what it holds, before it has its place among the columns. */
interface Drawn extends Omit<ColumnDrawn, 'column'> {
  readonly at: number;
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
  const timers = timersOf(viewed, timersPass(viewed)).map(({ of, at, stands }): Drawn => {
    if (stands === 'held') {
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
function lineOf(
  viewed: Viewed,
  stretches: readonly Stretch[],
  layout: Layout,
  rowOf: (stream: string) => string,
): LineAt {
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
    return { column, left: mark, stream: rowOf(stream), place };
  }
  const rank = rankOf(stretch, place);
  const its = layout.places.filter((each) => each.column === column);
  const there = its.find((each) => each.rank === rank)?.left;
  const before = its.findLast((each) => each.rank < rank)?.left ?? left;
  const after = its.find((each) => each.rank > rank)?.left ?? mark;
  return { column, left: there ?? (before + after) / 2, stream: rowOf(stream), place };
}

/**
 * The places of `stretch`: those asked of the session, or until it answers where it was set going
 * and stopped; of the moments among them, those `isStopDrawn` says are places (rows-shown.ts).
 */
function placesOf(
  stretch: Stretch,
  places: PlacesHeld,
  isStopDrawn: (moment: number) => boolean,
): readonly PlaceRanked[] {
  const [first] = momentsOf(stretch);
  const held = first && places.get(first.moment)?.places;
  const going = placeGoing(stretch);
  const last = stretch.stop && stoodAtEnd(stretch);
  const all: readonly Place[] =
    held ?? [going, last].flatMap((each) => (each === undefined ? [] : [{ moment: each.moment }]));
  return all
    .filter(({ moment, step }) => step !== undefined || isStopDrawn(moment))
    .map((place) => ({ place, rank: rankOf(stretch, place) }));
}

/**
 * The timeline of `viewed`, as it is looked at, over the `places` held of its run; `shows` is what
 * of it the person asked to see (rows-shown.ts), and `scale` how wide its columns are, of 1.
 */
export function timelineOf(viewed: Viewed, places: PlacesHeld, shows: Shows, scale = 1): Timeline {
  const shown = rowsShown(viewed, shows);
  const { nodes, isDrawn, leftOut } = shown;
  const year = yearOf(viewed.clock ?? 0);
  const stretches = stretchesOf(viewed.moments).filter(shown.isStretchDrawn);
  const isPlace = (moment: number) => {
    const told = viewed.moments[moment];
    return told === undefined || shown.isStopDrawn(told);
  };
  const before = past(viewed, stretches, year);
  const ahead = coming(viewed, year).filter(
    ({ ran }) => ran === undefined || isDrawn(streamOf(ran)),
  );
  const drawn = [...before, ...ahead].map((each, column) => ({ ...each, column }));
  const now = before.length;
  const laid = laidOut(
    stretches.map((stretch) => placesOf(stretch, places, isPlace)),
    drawn.length - now,
    viewed.moments.length - 1,
    scale,
  );
  const layout = { ...laid, stretches };
  const lanes = lanesUnder(shown, viewed, stretches, now);
  const line = lineOf(viewed, stretches, layout, (stream) => rowKey(lanes, stream));
  const { hideReturned } = shows;
  const { isStopDrawn } = shown;
  const read = {
    viewed,
    stretches,
    now,
    looked: line.column,
    hideReturned,
    drawn,
    isDrawn,
    isStopDrawn,
  };
  const tracks = tracksOf(nodes, lanes, read);
  const times = drawn.map(({ at }) => at);
  const placed = labelsPlaced(laid.columns);
  const written = labelsOf(placed.map(({ column }) => times[column] ?? 0));
  const ruler = placed.map((label, at) => ({ ...label, words: written[at] ?? '' }));
  const links = linksOf({ viewed, stretches, lanes, tracks });
  return { labels: labelsOf(times), ruler, tracks, links, now, layout, line, leftOut };
}
