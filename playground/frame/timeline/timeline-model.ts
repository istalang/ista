/**
 * The timeline as drawn (docs/work/playground/design.md §2.3, §2.4): what happened in the order
 * it happened, one column an event, a track per start and context, then what is to come: the
 * answers held and the timers waiting.
 *
 * - **Order, not scale:** a run waits for days between events a second apart, so columns are
 *   events, each labelled with its time, never a span of time drawn to scale.
 * - **Only what the session told:** a context's saves and where each thing waits now. What is to
 *   come is the session's own list of it, in the order it will pass.
 * - A pure reading of the view: the component only draws it.
 */

import {
  type EventOf,
  type RanBy,
  sameRan,
  type TimerNamed,
  type Viewed,
} from '@istalang/ista/playground';
import { dayAndTime, yearOf } from '../../kit/words/times.ts';
import { timersOf } from '../../panels/clock/timers-due.ts';
import { type RanNode, ranTree } from '../../panels/shared/ran-tree.ts';
import { isEnded } from '../../panels/shared/run-words.ts';
import { scopeOf } from '../../panels/shared/scope.ts';

type Site = NonNullable<EventOf<'save'>['site']>;

/** What a press on a mark does. */
export type MarkPress =
  | { readonly kind: 'goTo'; readonly ran: RanBy; readonly site: Site | undefined }
  /** A held one: the next in order is let through, whichever it is. */
  | { readonly kind: 'letThrough' }
  | { readonly kind: 'moveTo'; readonly timer: TimerNamed };

export interface Mark {
  readonly column: number;
  readonly kind: 'save' | 'wait' | 'due' | 'held';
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
  readonly marks: readonly Mark[];
}

export interface Timeline {
  /** A label over each column: its time, the day left out where it is the column before's. */
  readonly labels: readonly string[];
  readonly tracks: readonly Track[];
  /** The column of the present: past it is what is to come. */
  readonly now: number;
}

interface Happened {
  readonly ran: RanBy;
  readonly at: number;
  readonly kind: Mark['kind'];
  readonly words: string;
  readonly press: MarkPress | undefined;
}

function past(viewed: Viewed, nodes: readonly RanNode[], year: number): Happened[] {
  const saves = viewed.saves.map(({ context, at, site }): Happened => {
    const ran = { context };
    return {
      ran,
      at,
      kind: 'save',
      words: `Saved, ${dayAndTime(at, year)}`,
      press: { kind: 'goTo', ran, site },
    };
  });
  const waits = nodes.flatMap(({ ran, standing }) =>
    standing.waits.map(
      ({ since, site }): Happened => ({
        ran,
        at: since,
        kind: 'wait',
        words: `Waiting since ${dayAndTime(since, year)}`,
        press: { kind: 'goTo', ran, site },
      }),
    ),
  );
  return [...saves, ...waits].sort((first, second) => first.at - second.at);
}

function coming(viewed: Viewed, year: number): Happened[] {
  const ended = isEnded(viewed);
  const now = viewed.clock ?? 0;
  const held = (viewed.next?.held ?? []).flatMap((number): Happened[] => {
    const call = viewed.calls.get(number);
    return call === undefined
      ? []
      : [
          {
            ran: call.by,
            at: now,
            kind: 'held',
            words: 'An answer, held. Let the next in order through',
            press: { kind: 'letThrough' },
          },
        ];
  });
  const timers = timersOf(viewed).map(({ of, at, due }): Happened => {
    if (due) {
      return {
        ran: of,
        at,
        kind: 'held',
        words: 'A timer, due and held. Let the next in order through',
        press: { kind: 'letThrough' },
      };
    }
    const when = dayAndTime(at, year);
    return ended
      ? { ran: of, at, kind: 'due', words: `Timer due ${when}, never went off`, press: undefined }
      : {
          ran: of,
          at,
          kind: 'due',
          words: `Timer due ${when}. Move to it`,
          press: { kind: 'moveTo', timer: { of, at } },
        };
  });
  return [...held, ...timers];
}

function labelsOf(times: readonly number[], year: number): string[] {
  return times.map((time, at) => {
    const whole = dayAndTime(time, year);
    const before = times[at - 1];
    const [day = '', clock = whole] = whole.split(', ');
    return before !== undefined && dayAndTime(before, year).startsWith(`${day},`) ? clock : whole;
  });
}

/** The timeline of `viewed`; `hideReturned` leaves out the tracks of what returned. */
export function timelineOf(viewed: Viewed, hideReturned: boolean): Timeline {
  const nodes = ranTree(viewed, hideReturned, viewed.selection);
  const year = yearOf(viewed.clock ?? 0);
  const before = past(viewed, nodes, year);
  const after = coming(viewed, year);
  const events = [...before, ...after];
  const now = before.length;
  const scope = scopeOf(viewed);
  const tracks = nodes.map((node): Track => {
    const marks = events
      .map(({ ran, kind, words, press }, column) => ({
        ran,
        mark: { column, kind, words: `${node.words}: ${words}`, press },
      }))
      .filter(({ ran }) => sameRan(ran, node.ran))
      .map(({ mark }) => mark);
    const mine = marks.filter(({ column }) => column < now);
    const { state } = node.standing;
    const isLive = state === 'running' || state === 'waiting';
    return {
      node,
      inScope: scope(node.ran),
      isSelected: sameRan(node.ran, viewed.selection),
      from: mine[0]?.column ?? now,
      to: isLive ? now : (mine.at(-1)?.column ?? now),
      comingTo: Math.max(now, ...marks.map(({ column }) => column)),
      marks,
    };
  });
  return {
    labels: labelsOf(
      events.map(({ at }) => at),
      year,
    ),
    tracks,
    now,
  };
}
