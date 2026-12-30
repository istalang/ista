/**
 * The timeline's steps as the page asks them (docs/arch/playground.md, Stepping): from the line
 * stood on, in the context selected. Where each leads is the session's to say (`stepTo`); the page
 * stands there. A step that stopped short came to no place: the page is at the present, where its
 * context stands, and says why.
 */

import {
  momentsOf,
  nextOfAnother,
  type Place,
  personAwaited,
  type RanBy,
  ranOf,
  type StepAsked,
  type Stepped,
  sameRan,
  streamOf,
  stretchesOf,
  type Viewed,
} from '@istalang/ista/playground';
import { useRef } from 'react';
import { ranWords, standingOf } from '../../../kit/words/names.ts';
import type { BaseSession } from '../../../view/base-session.ts';
import { openCalls } from '../../../view/calls.ts';
import { lookedAt } from '../../../view/history/position.ts';
import { stoodThen, useStack, useStoodPlace } from '../../../view/history/stack-asked.ts';
import { standingState } from '../../../view/ran.ts';
import { callWords } from '../../../view/run.ts';
import type { PlacesHeld } from '../places-asked.ts';
import { newestPlace } from '../seek.ts';

type Way = StepAsked['way'];

/** Where a step goes from: a context, and the place it stands at; none where it has none yet. */
export interface SteppedFrom {
  readonly of: RanBy;
  readonly from: Place | undefined;
}

/** `place` as a command names it, the run it is of left out. */
const placeOf = ({ moment, step }: Place): Place =>
  step === undefined ? { moment } : { moment, step };

/** The last moment of `of`, by its number; none with nothing told of it. */
const lastOf = ({ moments }: Pick<Viewed, 'moments'>, of: RanBy) =>
  moments.findLast((moment) => moment?.stream === streamOf(of));

/** Where a step of `viewed`'s page goes from: the context selected, where it stood by then. */
function steppedFrom(viewed: Viewed): SteppedFrom | undefined {
  const last = viewed.moments.at(-1);
  const of = viewed.selection ?? lookedAt(viewed)?.ran ?? (last && ranOf(last.stream));
  if (of === undefined) {
    return undefined;
  }
  const looked = lookedAt(viewed);
  if (looked === undefined) {
    const newest = lastOf(viewed, of);
    return { of, from: newest && { moment: newest.moment } };
  }
  if (sameRan(of, looked.ran)) {
    return { of, from: placeOf(looked.place) };
  }
  return { of, from: stoodThen(viewed, looked, of).place };
}

/** The other context a step goes to next: the one that ran next, or that the next let through is of. */
function nextContext(viewed: Viewed, { of }: SteppedFrom, places: PlacesHeld): RanBy | undefined {
  const { position, moments, calls, next, timers = [], run } = viewed;
  const ran =
    position &&
    nextOfAnother(
      stretchesOf(moments),
      { stream: streamOf(of), after: position.moment },
      (stretch) => places.get(momentsOf(stretch)[0]?.moment ?? -1)?.ran !== false,
    );
  if (ran !== undefined) {
    return ranOf(ran.stream);
  }
  if (run?.life !== 'live') {
    return undefined;
  }
  // One it waits for that waits for the person is gone to before anything is let run.
  const asked = personAwaited(of, {
    awaitedBy: (each) => standingOf(each, viewed)?.waits ?? [],
    calls,
    asking: [...viewed.standIns.values()].flatMap(({ needsPerson, host }) =>
      needsPerson ? [host] : [],
    ),
  });
  if (asked !== undefined && !sameRan(asked.by, of)) {
    return asked.by;
  }
  const held = (next?.held ?? []).flatMap((call) => calls.get(call)?.by ?? []);
  const waiting = [...held, ...timers.map((timer) => timer.of)];
  return waiting.find((each) => !sameRan(each, of));
}

/** Which steps lead anywhere from `stepped`, as far as the page can tell without asking. */
function leads(
  viewed: Viewed,
  stepped: SteppedFrom | undefined,
  isCalled: boolean,
  places: PlacesHeld,
): Readonly<Record<Way, boolean>> {
  if (stepped === undefined) {
    return { back: false, over: false, into: false, out: false, context: false };
  }
  const { of, from } = stepped;
  const standing = standingOf(of, viewed);
  const isAtNewest = from?.step === undefined && from?.moment === lastOf(viewed, of)?.moment;
  const state = standing && standingState(standing, viewed.run?.life !== 'live');
  const goesOn = !isAtNewest || state === 'running' || state === 'waiting';
  const first = viewed.moments.find((moment) => moment?.stream === streamOf(of));
  return {
    back: from !== undefined && (from.step !== undefined || from.moment !== first?.moment),
    over: goesOn,
    into: goesOn,
    out: isCalled && goesOn,
    context: nextContext(viewed, stepped, places) !== undefined,
  };
}

/** Why a step of what `viewed` selects stopped short of where it was going, in the page's one message. */
function shortWords(viewed: Viewed, { short, call: held }: Stepped): string | undefined {
  if (short === undefined || short === 'left') {
    return undefined;
  }
  if (short === 'nothing') {
    return 'Nothing is left to let through.';
  }
  const call = held === undefined ? openCalls(viewed).inside[0] : viewed.calls.get(held);
  return call === undefined
    ? 'The step stopped: something waits for you.'
    : `The step stopped: ${callWords(call)} for ${ranWords(call.by, viewed)} waits for your answer.`;
}

/**
 * Whether `place`, come to from the present, is how its context stands there: its last, whoever
 * ran since. The page looks at the present still, and says the program is paused.
 */
const isStanding = (viewed: Viewed, { moment, step }: Place): boolean => {
  const stream = viewed.moments[moment]?.stream;
  const last = stream === undefined ? undefined : lastOf(viewed, ranOf(stream));
  return viewed.position === undefined && step === undefined && last?.moment === moment;
};

/** The steps of `session`'s page, each with whether it leads anywhere. */
export function useStepping(session: BaseSession, libraries: boolean, places: PlacesHeld) {
  const { now } = session;
  // What a step ran is heard by the time it is answered: what to say of it is read then.
  const latest = useRef(now);
  latest.current = now;
  const asks = useRef(0);
  const stepped = steppedFrom(now);
  const { of: whose, from: begun } = stepped ?? {};
  const place = useStoodPlace(session, whose, begun)?.at;
  const stack = useStack(session, whose, place)?.stack ?? [];
  /** Stands where the step of `of` came to, and says why it is short of where it went. */
  const stand = (of: RanBy, came: Stepped) => {
    const { place: stood, short } = came;
    const { current } = latest;
    const { run } = now;
    const ran = stood && current.moments[stood.moment];
    if (short !== undefined || (stood !== undefined && isStanding(current, stood))) {
      session.look(undefined);
      session.select(short === undefined && ran !== undefined ? ranOf(ran.stream) : of);
    } else if (stood !== undefined && run !== undefined) {
      session.look({ ...stood, run: run.run });
    }
    const why = shortWords({ ...current, selection: of }, came);
    if (why !== undefined) {
      session.say(why);
    }
  };
  const step = (way: Way) => {
    if (stepped === undefined) {
      return;
    }
    const { of } = stepped;
    asks.current += 1;
    const mine = asks.current;
    // Another context's next line is the next after where the page looks, whoever is selected.
    const from = way === 'context' ? (lookedAt(now)?.place ?? newestPlace(now)) : stepped.from;
    const looked = lookedAt(now)?.place ?? newestPlace(now);
    const asked = {
      ...(from === undefined ? {} : { from: placeOf(from) }),
      // Another context may have run since this one stood: what it came to is behind.
      ...(looked === undefined ? {} : { after: placeOf(looked) }),
    };
    session
      .command({ kind: 'stepTo', way, of, libraries, ...asked })
      .then((answer) => {
        // A step is under way for as long as the run takes: the page may look elsewhere by now, or
        // have asked for another, and is not taken from there.
        if (mine !== asks.current || latest.current.position !== now.position) {
          return;
        }
        if (answer.kind === 'done') {
          stand(of, answer.result);
        } else if (answer.kind === 'refused') {
          session.say(answer.why);
        }
      })
      .catch((error: unknown) => session.say(String(error)));
  };
  return {
    step,
    leads: leads(now, stepped, stack[0]?.isWaitedFor === true, places),
    next: stepped && nextContext(now, stepped, places),
  };
}
