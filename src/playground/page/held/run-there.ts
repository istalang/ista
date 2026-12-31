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
 * - **How a start or a context stood** is what its last moment by the place says it left
 *   (`stood`): the session's telling, the one there is, so nothing of a standing is worked out
 *   here. One with no moment yet was not there. At a step, the place's own stream runs: a step is
 *   before the moment that owns it, in the stretch that came to it.
 * - **A call that was answered later was open,** left for the person if the person answered it;
 *   one whose answer passed later was held.
 * - **A wait names no call asked later:** a context awaits its job from the `delegate`, before the
 *   job's live code made its call, and a moment's standing is read as the session knew it when it
 *   told the moment, the call known by then. There it awaits the job, no call of it yet.
 * - **The timers waiting** are read off the waits of what stood there, as at the present (timers-due.ts).
 * - **A stand-in** is as it last told of itself by the place, of what the page holds. It tells
 *   first as it is loaded, before any moment, so one with nothing by the place is one whose
 *   telling of then was let go of (`standInStatesKept`): it is not there, never there with no
 *   state, which would say it had published nothing.
 * - **The clock** is the place's moment's. The timeline's moments, the record and the builds are
 *   of no place: they are read off the page's holding, whatever is looked at.
 * - Memoized on the parts of the holding it reads, each immutable: a panel and its tab read one value,
 *   and an event that touches none of them (a clock's) leaves it the same.
 */

import { memo, SequenceMemo, weakly } from '../../../foundation/structures/memo/index.ts';
import type { Position } from '../../history/looking.ts';
import type { WaitShown } from '../../protocol/awaited.ts';
import type { EventOf, Standing } from '../../protocol/page-events.ts';
import { type RanBy, streamOf } from '../../protocol/ran-by.ts';
import type { Where } from '../../protocol/seen/place.ts';
import type { Projected } from './projection.ts';

type Moment = EventOf<'moment'>;
type Call = EventOf<'call'>;

/** What of a run is read as it stood at a place. */
export type RunThere = Pick<
  Projected,
  'clock' | 'starts' | 'contexts' | 'jobs' | 'calls' | 'logs' | 'standIns'
>;

/** What a page holds, with the place it looks at; none for the present. */
export interface Looking extends Projected {
  readonly position: Position | undefined;
}

/** What of the holding the derivation reads. */
type Read = Pick<
  Projected,
  'moments' | 'starts' | 'contexts' | 'jobs' | 'calls' | 'logs' | 'standIns' | 'standInsBefore'
>;

/** A place looked at, by its moment. */
interface Place {
  readonly moment: Moment;
  readonly step: number | undefined;
}

const derived = new SequenceMemo<object, RunThere>(weakly);

/** All that `stoodAt` reads, each the same object in the next view while no event changed it. */
const partsOf = (held: Read, position: Position): readonly object[] => [
  position,
  held.moments,
  held.starts,
  held.contexts,
  held.jobs,
  held.calls,
  held.logs,
  held.standIns,
  held.standInsBefore,
];

/** The run as it stood at the place `viewed` looks at: at the present, as the session tells it. */
export function runThere(viewed: Looking): RunThere {
  const { position, moments } = viewed;
  const moment = position && moments[position.moment];
  return position === undefined || moment === undefined
    ? viewed
    : derived.get(partsOf(viewed, position), () =>
        stoodAt(viewed, { moment, step: position.step }),
      );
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

function stoodAt(held: Read, place: Place): RunThere {
  const had = happenedBy(place);
  const last = lastBy(held.moments, place);
  const calls = new Map(
    [...held.calls]
      .filter(([, call]) => had(call.askedWhere))
      .map(([number, call]) => [number, callThere(call, had)]),
  );
  const there = { last, place, isAsked: (call: number) => calls.has(call) };
  const starts = standingThere(held.starts, ({ name }) => ({ start: name }), there);
  const contexts = standingThere(held.contexts, ({ name }) => ({ context: name }), there);
  const jobs = standingThere(held.jobs, (job) => ({ job }), there);
  const clock = place.moment.at;
  return {
    clock,
    starts,
    contexts,
    jobs,
    calls,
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

/** The last moment of each stream by `place`: a step looked at is before its moment. */
function lastBy(moments: readonly Moment[], { moment, step }: Place): ReadonlyMap<string, Moment> {
  const by = step === undefined ? moment.moment + 1 : moment.moment;
  return new Map(moments.slice(0, by).map((each) => [each.stream, each]));
}

const running: Standing = { state: 'running', waits: [] };

/** A place, with what is read of it for every standing there. */
interface There {
  readonly place: Place;
  /** The last moment of each stream by the place. */
  readonly last: ReadonlyMap<string, Moment>;
  /** Whether the call numbered so had been asked by the place. */
  readonly isAsked: (call: number) => boolean;
}

/** `wait`, naming its call only where that was asked there (the banner). */
function waitThere(wait: WaitShown, isAsked: There['isAsked']): WaitShown {
  if ((wait.kind !== 'call' && wait.kind !== 'job') || wait.call === undefined) {
    return wait;
  }
  if (isAsked(wait.call)) {
    return wait;
  }
  const { call: _, standIn: __, ...awaited } = wait;
  return awaited;
}

/** Each of `told` that was there by the place of `there`, as it stood (the banner), in the order held. */
function standingThere<Told extends Standing>(
  told: ReadonlyMap<string, Told>,
  ranOf: (told: Told) => RanBy,
  { last, place: { moment, step }, isAsked }: There,
): ReadonlyMap<string, Told> {
  const there = new Map<string, Told>();
  for (const [name, known] of told) {
    const stream = streamOf(ranOf(known));
    const stood =
      step !== undefined && moment.stream === stream ? running : last.get(stream)?.stood;
    if (stood !== undefined) {
      const { state: _, waits: __, returned: ___, error: ____, ...named } = known;
      const then: Standing = {
        ...stood,
        waits: stood.waits.map((wait) => waitThere(wait, isAsked)),
      };
      // What is left of `Told` is what names it, which no standing changes.
      there.set(name, { ...named, ...then } as Told);
    }
  }
  return there;
}
