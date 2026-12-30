/**
 * The timeline as drawn (docs/arch/playground.md, Pacing, The record): what happened in the order
 * it happened, one column a stretch, a track per start and context, then what is to come: the
 * answers held and the timers waiting.
 *
 * - **Order, not scale:** a run waits for days between events a second apart, so a column is a
 *   stretch some stream ran, labelled with its time, never a span of time drawn to scale.
 * - **Everything that happened stays:** the columns are the run's moments (view/history/stretches.ts),
 *   which the session keeps whole, so a wait answered long ago is still on its track.
 * - **A column holds one mark:** how its stretch stopped (it awaited, returned, failed), drawn as
 *   a save where the context committed there. What set the stretch going is where its bar starts.
 * - **The line is where the page looks:** the present, or the position (view/history/position.ts), at its
 *   moment's column and, inside a stretch, as far along it as its step is.
 * - A pure reading of the view: the component only draws it.
 */

import {
  type RanBy,
  sameRan,
  streamOf,
  type TimerNamed,
  type Viewed,
} from '@istalang/ista/playground';
import { scopeOf } from '../../kit/session/scope.ts';
import { clockTime, dateAndTime, dayAndTime, dayOf, yearOf } from '../../kit/words/times.ts';
import { awaitedWords } from '../../panels/shared/awaited-words.ts';
import { stretchWords } from '../../panels/shared/moment-words.ts';
import { lookedAt, type Position } from '../../view/history/position.ts';
import {
  type Moment,
  momentsOf,
  type Stretch,
  stepsOwned,
  stretchesOf,
} from '../../view/history/stretches.ts';
import { type RanNode, ranTree } from '../../view/ran.ts';
import { isEnded } from '../../view/run.ts';
import { timersOf } from '../../view/timers.ts';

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

export interface Track {
  readonly node: RanNode;
  /** Whether the selection covers it. */
  readonly inScope: boolean;
  readonly isSelected: boolean;
  /** The columns its bar spans, and how far its dashed line to what is to come goes on. */
  readonly from: number;
  readonly to: number;
  readonly comingTo: number;
  /** The columns it ran in. */
  readonly ran: readonly number[];
  readonly marks: readonly Mark[];
}

/** Where the line stands: a column, and how far into it, from its left (0) to its mark (1). */
export interface LineAt {
  readonly column: number;
  readonly along: number;
  /** Whose track the place looked at is on; none for the present. */
  readonly stream: string | undefined;
  /** The place looked at, by its moment and its step, as the page names one; none for the present. */
  readonly place: string | undefined;
}

export interface Timeline {
  /** A label over each column: its time, the day left out where it is the column before's. */
  readonly labels: readonly string[];
  readonly tracks: readonly Track[];
  /** The column of the present: past it is what is to come. */
  readonly now: number;
  readonly line: LineAt;
}

interface Drawn {
  readonly ran: RanBy | undefined;
  readonly at: number;
  /** None for a stretch still running: its bar goes on to the present. */
  readonly mark: Omit<Mark, 'column'> | undefined;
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
  const rans = new Map<string, RanBy>([
    ...[...viewed.starts.keys()].map((start) => [streamOf({ start }), { start }] as const),
    ...[...viewed.contexts.keys()].map((context) => [streamOf({ context }), { context }] as const),
  ]);
  return stretches.map((stretch): Drawn => {
    const { stop, saved } = stretch;
    const last = momentsOf(stretch).at(-1);
    const at = last?.at ?? 0;
    const shown = saved ?? stop;
    return {
      ran: rans.get(stretch.stream),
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
  const ended = isEnded(viewed);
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
  const timers = timersOf(viewed).map(({ of, at, due }): Drawn => {
    if (due) {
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
    return {
      ran: of,
      at,
      mark: ended
        ? { kind: 'due', words: `Timer due ${when}, never went off`, press: undefined }
        : {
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
      : dateAndTime(time);
  });
}

/** Where the line stands looking at `position`: the present where there is none. */
function lineOf(
  viewed: Viewed,
  stretches: readonly Stretch[],
  position: Position | undefined,
  now: number,
): LineAt {
  const looked = lookedAt(viewed, position);
  const column = stretches.findIndex((each) =>
    momentsOf(each).some((its) => its.moment === looked?.moment.moment),
  );
  const stretch = stretches[column];
  if (looked === undefined || stretch === undefined) {
    return { column: now, along: 0, stream: undefined, place: undefined };
  }
  const { stream, moment } = looked.moment;
  const { step } = position ?? {};
  const at = { column, stream, place: step === undefined ? `${moment}` : `${moment}:${step}` };
  if (stretch.going.includes(looked.moment)) {
    return { ...at, along: 0 };
  }
  const owned = stepsOwned(stretches, moment);
  return owned === undefined || step === undefined
    ? { ...at, along: 1 }
    : { ...at, along: (step - owned.from + 1) / (owned.to - owned.from + 2) };
}

/**
 * The timeline of `viewed` looked at from `position`; `hideReturned` leaves out the tracks of
 * what returned.
 */
export function timelineOf(
  viewed: Viewed,
  hideReturned: boolean,
  position: Position | undefined,
): Timeline {
  const nodes = ranTree(viewed, hideReturned, viewed.selection);
  const year = yearOf(viewed.clock ?? 0);
  const stretches = stretchesOf(viewed.moments);
  const before = past(viewed, stretches, year);
  const drawn = [...before, ...coming(viewed, year)];
  const now = before.length;
  const scope = scopeOf(viewed);
  const tracks = nodes.map((node): Track => {
    const mine = drawn
      .map((each, column) => ({ ...each, column }))
      .filter((each) => sameRan(each.ran, node.ran));
    const ran = mine.flatMap(({ column }) => (column < now ? [column] : []));
    const { state } = node.standing;
    const isLive = state === 'running' || state === 'waiting' || state === 'resting';
    return {
      node,
      inScope: scope(node.ran),
      isSelected: sameRan(node.ran, viewed.selection),
      from: ran[0] ?? now,
      to: isLive ? now : (ran.at(-1) ?? now),
      comingTo: Math.max(now, ...mine.map(({ column }) => column)),
      ran,
      marks: mine.flatMap(({ mark, column }) =>
        mark === undefined ? [] : [{ ...mark, column, words: `${node.words}: ${mark.words}` }],
      ),
    };
  });
  return {
    labels: labelsOf(drawn.map(({ at }) => at)),
    tracks,
    now,
    line: lineOf(viewed, stretches, position, now),
  };
}
