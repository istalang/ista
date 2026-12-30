/**
 * A run as it stood at the place a page looks at (docs/arch/playground.md, The record): the one
 * derivation every panel reads, the frame's and a plug-in's, so no panel filters by itself and no
 * two of them disagree on what had happened by a place.
 *
 * - **At the present it is what the session tells,** the page's own holding, untouched. Looked
 *   back from, it is read off what the page already holds: nothing is asked of the session, which
 *   holds no place.
 * - **What had happened by a place** is said by where each thing happened (protocol/ran-by.ts
 *   `Where`). What the place's own stream did is ordered by its step against the step looked at,
 *   so a log is gone at the line before the one that wrote it, as a variable's value is. Anything
 *   else is ordered by the moments: it is there from the moment it happened before.
 * - **How a start or a context stood** is its last moment by the place: what set it going left it
 *   running, a stop left it waiting on what the moment says, at rest, failed. Where that moment
 *   is its last of all and the session tells it standing so, what the session tells is taken
 *   whole, which holds more of a wait and of an end than a moment does. One with no moment yet
 *   was not there.
 * - **A call that was answered later was open,** left for the person if the person answered it;
 *   one whose answer passed later was held.
 * - **The timers waiting** are those the streams waiting there await, each run's earliest, due
 *   where the clock there had reached it.
 * - **A stand-in** is as it last told of itself by the place, of what the page holds. It tells
 *   first as it is loaded, before any moment, so one with nothing by the place is one whose
 *   telling of then was let go of (`standInStatesKept`): it is not there, never there with no
 *   state, which would say it had published nothing.
 * - **The clock** is the place's moment's. The timeline's moments, the record and the builds are
 *   of no place: they are read off the page's holding, whatever is looked at.
 * - Memoized on the holding itself, which is immutable: a panel and its tab read one value.
 */

import { memo } from '../../../foundation/structures/memo/index.ts';
import type { Awaited, WaitShown } from '../../protocol/awaited.ts';
import type { EventOf, Standing } from '../../protocol/page-events.ts';
import { type RanBy, sameRan, streamOf, type Where } from '../../protocol/ran-by.ts';
import type { Projected } from './projection.ts';

type Moment = EventOf<'moment'>;
type Call = EventOf<'call'>;

/** What of a run is read as it stood at a place. */
export type RunThere = Pick<
  Projected,
  'clock' | 'timers' | 'starts' | 'contexts' | 'calls' | 'logs' | 'standIns'
>;

/** What a page holds, with the place it looks at: a moment, or a step its moment owns; none for the present. */
export interface Looking extends Projected {
  readonly position: { readonly moment: number; readonly step?: number } | undefined;
}

/** A place looked at, by its moment. */
interface Place {
  readonly moment: Moment;
  readonly step: number | undefined;
}

const derived = new WeakMap<Looking, RunThere>();

/** The run as it stood at the place `viewed` looks at: at the present, as the session tells it. */
export function runThere(viewed: Looking): RunThere {
  const { position, moments } = viewed;
  const moment = position && moments[position.moment];
  return position === undefined || moment === undefined
    ? viewed
    : memo(derived, viewed, () => stoodAt(viewed, { moment, step: position.step }));
}

const wholes = new WeakMap<Looking, Looking>();

/**
 * All of `viewed` with the run as it stood at the place it looks at; itself at the present. What
 * is of no place (the moments, the record, the builds, the run's life) is as `viewed` has it.
 */
export function viewedThere<Held extends Looking>(viewed: Held): Held {
  const there = runThere(viewed);
  return there === viewed
    ? viewed
    : (memo(wholes, viewed, () => ({ ...viewed, ...there })) as Held);
}

function stoodAt(held: Projected, place: Place): RunThere {
  const had = happenedBy(place);
  const ended = endsOf(held.moments);
  const starts = standingThere(held.starts, ({ name }) => ({ start: name }), ended, place);
  const contexts = standingThere(held.contexts, ({ name }) => ({ context: name }), ended, place);
  const clock = place.moment.at;
  return {
    clock,
    starts,
    contexts,
    timers: timersOf(held.timers, clock, [
      ...[...starts].map(([name, { waits }]) => ({ of: { start: name }, waits })),
      ...[...contexts].map(([name, { waits }]) => ({ of: { context: name }, waits })),
    ]),
    calls: new Map(
      [...held.calls]
        .filter(([, call]) => had(call.askedWhere))
        .map(([number, call]) => [number, callThere(call, had)]),
    ),
    logs: held.logs.filter(({ where }) => had(where)),
    standIns: new Map(
      [...held.standIns].flatMap(([id, latest]) => {
        const told = [...(held.standInsBefore.get(id) ?? []), latest];
        const then = told.findLast(({ where }) => had(where));
        return then === undefined ? [] : [[id, then] as const];
      }),
    ),
  };
}

/** Whether what happened `where` had by `place` (the banner). */
function happenedBy({ moment, step }: Place) {
  // A moment with no step is of a stream that had recorded nothing: none of its steps had run.
  const looked = step ?? moment.step ?? -1;
  return ({ before, ran }: Where): boolean =>
    ran?.stream === moment.stream ? ran.step <= looked : before <= moment.moment;
}

/** `call`, which had been asked there, as it stood: held where it ended later, open where it was answered later. */
function callThere(call: Call, had: (where: Where) => boolean): Call {
  const { endedWhere, answeredWhere, outcome: _, answered: __, answerer, ...asked } = call;
  if (endedWhere === undefined || had(endedWhere)) {
    return call;
  }
  if (answeredWhere !== undefined && had(answeredWhere)) {
    const { endedWhere: ___, ...held } = call;
    return { ...held, state: 'held' };
  }
  // The person's where the person answered it later, or never did.
  return { ...asked, state: 'open', toAnswer: answerer?.kind === 'person' || call.toAnswer };
}

/** The moments that say how each stream stands, by stream, in order: a save changes nothing of it. */
function endsOf(moments: readonly Moment[]): ReadonlyMap<string, readonly Moment[]> {
  const ends = new Map<string, Moment[]>();
  for (const moment of moments) {
    if (moment !== undefined && moment.what.kind !== 'saved') {
      ends.set(moment.stream, [...(ends.get(moment.stream) ?? []), moment]);
    }
  }
  return ends;
}

/** How a stream stood by the moment `last`, as much as a moment says of it. */
function stoodBy({ what, at, site }: Moment): Standing {
  switch (what.kind) {
    case 'awaited':
      return {
        state: 'waiting',
        waits: what.on.map((awaited) => ({ ...awaited, since: at, site, waypoint: undefined })),
      };
    case 'returned':
      return {
        state: 'returned',
        waits: [],
        ...(what.value === undefined ? {} : { returned: what.value }),
      };
    case 'failed':
      return { state: 'failed', waits: [], error: { message: what.message, trace: [] } };
    case 'unsettled':
      return { state: 'unsettled', waits: [] };
    default:
      return { state: 'running', waits: [] };
  }
}

/** Each of `told` that was there by `place`, as it stood (the banner), in the order held. */
function standingThere<Told extends Standing>(
  told: ReadonlyMap<string, Told>,
  ranOf: (told: Told) => RanBy,
  ends: ReadonlyMap<string, readonly Moment[]>,
  { moment, step }: Place,
): ReadonlyMap<string, Told> {
  const there = new Map<string, Told>();
  for (const [name, known] of told) {
    const ran = ranOf(known);
    const own = ends.get(streamOf(ran)) ?? [];
    // A step looked at is before its moment, its stream running to it.
    const past = own.filter((each) =>
      step === undefined ? each.moment <= moment.moment : each.moment < moment.moment,
    );
    const last = past.at(-1);
    if (step !== undefined && moment.stream === streamOf(ran)) {
      there.set(name, standing(known, { state: 'running', waits: [] }));
    } else if (last !== undefined) {
      const stood = stoodBy(last);
      const isLatest = last === own.at(-1) && known.state === stood.state;
      there.set(name, isLatest ? known : standing(known, stood));
    }
  }
  return there;
}

/** `told`, standing as `stood` says and no other way. */
function standing<Told extends Standing>(told: Told, stood: Standing): Told {
  const { returned: _, error: __, ...named } = told;
  // What is left of `Told` is what names it, which no standing changes.
  return { ...named, ...stood } as Told;
}

type Timer = Projected['timers'][number];

/**
 * The timers the streams `waiting` there await, each run's earliest, in firing order: one the
 * session still tells keeps where it was set.
 */
function timersOf(
  told: readonly Timer[],
  clock: number,
  waiting: readonly { readonly of: RanBy; readonly waits: readonly (WaitShown | Awaited)[] }[],
): readonly Timer[] {
  return waiting
    .flatMap(({ of, waits }) => {
      const due = waits.flatMap(({ kind, until }) =>
        kind === 'timer' && until !== undefined ? [until] : [],
      );
      return due.length === 0 ? [] : [{ of, at: Math.min(...due) }];
    })
    .map(({ of, at }) => {
      const { set } = told.find((timer) => timer.at === at && sameRan(timer.of, of)) ?? {};
      return { of, at, due: at <= clock, ...(set === undefined ? {} : { set }) };
    })
    .sort((first, second) => first.at - second.at);
}
