/**
 * The timeline's steps as the page asks them (docs/arch/playground.md, Stepping): from the line
 * stood on, in the context selected. Where each leads is the session's to say (`stepTo`); the page
 * stands there. A step that stopped short came to no place: the page is at the present, where its
 * context stands, and says why.
 */

import {
  barePlace,
  isPlaceBefore,
  lastMomentOf,
  momentsOf,
  nextStretch,
  ofAnotherTrack,
  onTrack,
  type PathsShown,
  type Place,
  personAwaited,
  type RanBy,
  ranOf,
  refusalOf,
  resultOf,
  type StepAsked,
  type Stepped,
  sameRan,
  sameTrack,
  streamOf,
  stretchesOf,
  thrownMessage,
  timersOf,
  timersPass,
  trackOf,
  type Viewed,
} from '@istalang/ista/playground';
import { useRef, useState } from 'react';
import { latestAsked } from '../../../kit/session/latest-asked.ts';
import { ranWords, standingOf } from '../../../kit/words/names.ts';
import type { BaseSession } from '../../base-session.ts';
import { openCalls } from '../../calls.ts';
import { lookedAt, newestPlace } from '../../history/position.ts';
import { useStackThere } from '../../history/stack-there.ts';
import { stoodThen } from '../../history/stood-then.ts';
import { standingState } from '../../ran.ts';
import { callWords } from '../../run.ts';
import type { PlacesHeld } from '../places-asked.ts';

type Way = StepAsked['way'];

/** Where a step goes from: a context, and the place it stands at; none where it has none yet. */
export interface SteppedFrom {
  readonly of: RanBy;
  readonly from: Place | undefined;
}

/** The last moment of `of`; none with nothing told of it. */
const lastOf = ({ moments }: Pick<Viewed, 'moments'>, of: RanBy) =>
  lastMomentOf(moments, streamOf(of));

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
    return { of, from: barePlace(looked.place) };
  }
  return { of, from: stoodThen(viewed, looked, of).place };
}

/**
 * Where a step to another context goes from: the place the page looks at and the context it is of,
 * whoever is selected, so each press leaves where the last one came to. At the present, the
 * context selected and the newest place.
 */
function contextLeft(viewed: Viewed, stepped: SteppedFrom): SteppedFrom {
  const looked = lookedAt(viewed);
  return looked === undefined
    ? { of: stepped.of, from: newestPlace(viewed) }
    : { of: looked.ran, from: looked.place };
}

/** The other context a step goes to next: the one that ran next, or that the next let through is of. */
function nextContext(viewed: Viewed, { of }: SteppedFrom, places: PlacesHeld): RanBy | undefined {
  const { position, moments, calls, next, run } = viewed;
  const ran =
    position &&
    nextStretch(stretchesOf(moments), position.moment, {
      of: ofAnotherTrack(of),
      ran: (stretch) => places.get(momentsOf(stretch)[0]?.moment ?? -1)?.ran !== false,
    });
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
    standIns: [...viewed.standIns.values()],
  });
  if (asked !== undefined && !sameTrack(asked.by, of)) {
    return asked.by;
  }
  const held = (next?.held ?? []).flatMap((call) => calls.get(call)?.by ?? []);
  const waiting = [...held, ...timersOf(viewed, timersPass(viewed)).map((timer) => timer.of)];
  return waiting.find((each) => !sameTrack(each, of));
}

/** Whether `ran` runs or waits still, in a run that is not over. */
function isGoing(viewed: Viewed, ran: RanBy): boolean {
  const standing = standingOf(ran, viewed);
  const state = standing && standingState(standing, viewed.run?.life !== 'live');
  return state === 'running' || state === 'waiting';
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
  // A job is its context's to step: its track goes on while either does, from the first of either.
  const isLive = (each: RanBy) => isGoing(viewed, each);
  const itsOwn = onTrack(of);
  const moments = viewed.moments.filter(({ stream }) => itsOwn(stream));
  const isAtNewest = from?.step === undefined && from?.moment === moments.at(-1)?.moment;
  const goesOn = !isAtNewest || isLive(of) || isLive(trackOf(of));
  const [first] = moments;
  return {
    back: from !== undefined && (from.step !== undefined || from.moment !== first?.moment),
    over: goesOn,
    into: goesOn,
    out: isCalled && goesOn,
    context: nextContext(viewed, contextLeft(viewed, stepped), places) !== undefined,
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
 * Whether `place` is how its context stands now, the last of its track, whoever ran since: come to
 * from the present, or from a place after it. The page looks at the present, and says the program
 * is paused: a step never takes it back in time, and one gone to where it waits, having run
 * nothing since the place looked at, stands at the present. A job's last place is no present of
 * its context, which went on: asked of the job alone, every job's end would be one. One that
 * runs or waits still is: its context only waits for it, whatever it was told since (a context
 * gone to for the question its job asks the person).
 */
export const isStanding = (viewed: Viewed, place: Place): boolean => {
  const { position, moments } = viewed;
  const stream = moments[place.moment]?.stream;
  if (stream === undefined || place.step !== undefined) {
    return false;
  }
  const ran = ranOf(stream);
  const isLastOf = (its: (stream: string) => boolean) =>
    moments.findLast((each) => its(each.stream))?.moment === place.moment;
  const isLast =
    isLastOf(onTrack(ran)) ||
    ('job' in ran && isGoing(viewed, ran) && isLastOf((each) => each === stream));
  return isLast && (position === undefined || isPlaceBefore(place, position));
};

/** Stands where the step of `of` came to, as the page is by then (`now`), and says why it is short of where it went. */
function stand(session: BaseSession, now: Viewed, of: RanBy, came: Stepped): void {
  const { place, short } = came;
  const { run } = session.now;
  const ran = place && now.moments[place.moment];
  if (short !== undefined || (place !== undefined && isStanding(now, place))) {
    session.look(undefined);
    session.select(short === undefined && ran !== undefined ? ranOf(ran.stream) : of);
  } else if (place !== undefined && run !== undefined) {
    session.look({ ...place, run: run.run });
  }
  const why = shortWords({ ...now, selection: of }, came);
  if (why !== undefined) {
    session.say(why);
  }
}

/** The steps of `session`'s page, each with whether it leads anywhere. */
/** `paths` are those the person asked to see: what a step stands on, and goes out to. */
export function useStepping(session: BaseSession, places: PlacesHeld, paths: PathsShown) {
  const { now } = session;
  // What a step ran is heard by the time it is answered: what to say of it is read then.
  const latest = useRef(now);
  latest.current = now;
  const [asks] = useState(latestAsked);
  const stepped = steppedFrom(now);
  const then = lookedAt(now) && { place: stepped?.from };
  const { stack } = useStackThere(session, stepped?.of, then, paths);
  const step = (way: Way) => {
    if (stepped === undefined) {
      return;
    }
    const { of, from } = way === 'context' ? contextLeft(now, stepped) : stepped;
    const isLatest = asks();
    const looked = lookedAt(now)?.place ?? newestPlace(now);
    const asked = {
      ...(from === undefined ? {} : { from: barePlace(from) }),
      // Another context may have run since this one stood: what it came to is behind.
      ...(looked === undefined ? {} : { after: barePlace(looked) }),
    };
    session
      .command({ kind: 'stepTo', way, of, paths, ...asked })
      .then((answer) => {
        // A step is under way for as long as the run takes: the page may look elsewhere by now, or
        // have asked for another, and is not taken from there.
        if (!isLatest() || latest.current.position !== now.position) {
          return;
        }
        const came = resultOf(answer);
        const refusal = refusalOf(answer);
        if (came !== undefined) {
          stand(session, latest.current, of, came);
        } else if (refusal !== undefined) {
          session.say(refusal);
        }
      })
      .catch((error: unknown) => session.say(thrownMessage(error)));
  };
  return {
    step,
    leads: leads(now, stepped, stack?.stack[0]?.isWaitedFor === true, places),
    next: stepped && nextContext(now, contextLeft(now, stepped), places),
  };
}
