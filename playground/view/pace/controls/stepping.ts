/**
 * The timeline's steps as the page asks them (docs/arch/playground.md, Stepping): from the line
 * stood on, in the context selected. Where each leads is the session's to say (`stepTo`); the page
 * stands there. A step that stopped short came to no place: the page is at the present, where its
 * context stands, and says why. A step back undoes the step forward that brought the page where
 * it stands (steps-taken.ts), and asks the session only from a place no step came to. A step back
 * into asks the session what returned to the place stood on, and where nothing did is the step
 * back, a step undone as any. Neither leads anywhere from the first place of a start, which no
 * line began: the page knows it by the places it holds of the run.
 */

import {
  type Answered,
  barePlace,
  isPlaceBefore,
  isSamePlace,
  isStepForward,
  lastMomentOf,
  onTrack,
  type PathsShown,
  type Place,
  type RanBy,
  ranOf,
  refusalOf,
  resultOf,
  type StepAsked,
  type Stepped,
  type StepWay,
  sameRan,
  streamOf,
  thrownMessage,
  trackOf,
  type Viewed,
} from '@istalang/ista/playground';
import { useState } from 'react';
import { latestAsked } from '../../../kit/session/latest-asked.ts';
import { ranWords, standingOf } from '../../../kit/words/names.ts';
import type { BaseSession } from '../../base-session.ts';
import { openCalls } from '../../calls.ts';
import { lookBack, lookedAt, newestPlace } from '../../history/position.ts';
import { useStackThere } from '../../history/stack-there.ts';
import { stoodThen } from '../../history/stood-then.ts';
import { standingState } from '../../ran.ts';
import { callWords } from '../../run.ts';
import { firstPlaceOf, type PlacesHeld } from '../places-asked.ts';
import { lastUndone, noSteps, type Stood, stepTaken, stepUndone, stoodNow } from './steps-taken.ts';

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

/** Whether `ran` runs or waits still, in a run that is not over. */
function isGoing(viewed: Viewed, ran: RanBy): boolean {
  const standing = standingOf(ran, viewed);
  const state = standing && standingState(standing, viewed.run?.life !== 'live');
  return state === 'running' || state === 'waiting';
}

/** What the page knows of where it stands beyond what it views, for what its steps lead to. */
export interface StoodKnown {
  /** Whether a line called the frame stood in. */
  readonly isCalled: boolean;
  /** The places of the run, as far as they are held. */
  readonly places: PlacesHeld;
}

/**
 * Which steps lead anywhere from `stepped`, as far as the page can tell without asking;
 * `isUndone` where a step back undoes a step of the page's.
 */
function leads(
  viewed: Viewed,
  stepped: SteppedFrom | undefined,
  { isCalled, places }: StoodKnown,
  isUndone: boolean,
): Readonly<Record<StepWay, boolean>> {
  if (stepped === undefined) {
    return { back: isUndone, backInto: isUndone, over: false, into: false, out: false };
  }
  const { of, from } = stepped;
  // A job is its context's to step: its track goes on while either does, from the first of either.
  const isLive = (each: RanBy) => isGoing(viewed, each);
  const itsOwn = onTrack(of);
  const moments = viewed.moments.filter(({ stream }) => itsOwn(stream));
  const isAtNewest = from?.step === undefined && from?.moment === moments.at(-1)?.moment;
  const goesOn = !isAtNewest || isLive(of) || isLive(trackOf(of));
  const [first] = moments;
  const isBefore = from !== undefined && (from.step !== undefined || from.moment !== first?.moment);
  // Nothing is before the first place of a start: no line began it, as one did a context or a job.
  const begins = 'start' in of ? firstPlaceOf(places, viewed, streamOf(of)) : undefined;
  const isFirst = from !== undefined && begins !== undefined && isSamePlace(from, begins);
  const back = isUndone || (isBefore && !isFirst);
  return { back, backInto: back, over: goesOn, into: goesOn, out: isCalled && goesOn };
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

/** A step answered: whose it is, and whether it is one forward. */
interface StoodFor {
  readonly of: RanBy;
  readonly forward: boolean;
}

/**
 * Stands where the step of `of` came to, as the page is by then, and says why it is short
 * of where it went. Only a step `forward` comes to the present: one back is to a place gone by,
 * which a lane that ended has its last as.
 */
function stand(session: BaseSession, { of, forward }: StoodFor, came: Stepped): void {
  // What the step ran is heard by the time it is answered: what to say of it is read then.
  const now = session.latest();
  const { place, short } = came;
  const { run } = session.now;
  const ran = place && now.moments[place.moment];
  const isPresent = forward && place !== undefined && isStanding(now, place);
  if (short !== undefined || isPresent) {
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

/** What the step `way` from `stepped` asks of the session, as the page stands (`now`). */
function stepAsked(
  now: Viewed,
  paths: PathsShown,
  way: StepWay,
  { of, from }: SteppedFrom,
): StepAsked {
  const looked = lookedAt(now)?.place ?? newestPlace(now);
  return {
    way,
    of,
    paths,
    ...(from === undefined ? {} : { from: barePlace(from) }),
    // Another context may have run since this one stood: what it came to is behind.
    ...(looked === undefined ? {} : { after: barePlace(looked) }),
  };
}

/**
 * Where the page of `session` stands by `answer`, a step's of `of`: where the session says, or
 * nowhere else with its refusal said.
 */
function stoodBy(
  session: BaseSession,
  stepped: StoodFor,
  answer: Answered<'stepTo'>,
): Stood | undefined {
  const came = resultOf(answer);
  const refusal = refusalOf(answer);
  if (came === undefined) {
    if (refusal !== undefined) {
      session.say(refusal);
    }
    return undefined;
  }
  stand(session, stepped, came);
  return stoodNow(session.latest());
}

/** What came of a step asked of the session. */
type Asked =
  /** The page looks elsewhere by now, or asked for another: it is not taken from there. */
  | { readonly kind: 'left' }
  /** A step back into, and nothing returned where it was asked from: the step back is what is left. */
  | { readonly kind: 'nothingReturned' }
  /** The page stands by the answer: `came`, or nowhere else with the refusal said. */
  | { readonly kind: 'stood'; readonly came: Stood | undefined };

/** Asks `session` for the step `asked` of `of`, and stands where it answers; `isLatest` says whether the page asked for none since. */
async function askedOf(
  session: BaseSession,
  asked: StepAsked,
  of: RanBy,
  isLatest: () => boolean,
): Promise<Asked> {
  const { now } = session;
  const answer = await session.command({ kind: 'stepTo', ...asked });
  // A step is under way for as long as the run takes.
  if (!isLatest() || session.latest().position !== now.position) {
    return { kind: 'left' };
  }
  const isAnswered = resultOf(answer)?.place !== undefined || refusalOf(answer) !== undefined;
  return asked.way === 'backInto' && !isAnswered
    ? { kind: 'nothingReturned' }
    : { kind: 'stood', came: stoodBy(session, { of, forward: isStepForward(asked.way) }, answer) };
}

/**
 * The steps a page takes, over whatever session it is given at each: the steps forward it took
 * (steps-taken.ts) and which of its asks is the latest. One for a page, which React keeps and a
 * test of a real run drives with no component.
 */
export function pageSteps() {
  let taken = noSteps;
  const asks = latestAsked();
  /** The step forward a step back undoes as `viewed` stands; none where it asks the session. */
  const undone = (viewed: Viewed) => stepUndone(taken, stoodNow(viewed));
  /** Asks the session for the step `way` from `stepped`, a step forward kept as taken; what came of it. */
  async function ask(
    session: BaseSession,
    paths: PathsShown,
    way: StepWay,
    stepped: SteppedFrom,
  ): Promise<Asked['kind']> {
    const { now } = session;
    const asked = await askedOf(session, stepAsked(now, paths, way, stepped), stepped.of, asks());
    const came = asked.kind === 'stood' ? asked.came : undefined;
    // Begun where the page looked; at the present, where the one stepped stood then.
    const place = lookedAt(now)?.place ?? stepped.from;
    const before = stoodNow(now);
    if (isStepForward(way) && came !== undefined && place !== undefined && before !== undefined) {
      taken = stepTaken(taken, { before, came }, { place, of: stepped.of });
    }
    return asked.kind;
  }
  /** The step back of `session`'s page: the last step forward undone, or the session's from a place no step came to. */
  function back(session: BaseSession, paths: PathsShown): Promise<unknown> {
    const { now } = session;
    const last = undone(now);
    if (last !== undefined && now.run !== undefined) {
      lookBack(session, { ...last.place, run: now.run.run });
      session.select(last.of);
      taken = lastUndone(taken, stoodNow(session.latest()));
      return Promise.resolve();
    }
    // Come here by no step: every step before is of somewhere else.
    taken = noSteps;
    const stepped = steppedFrom(now);
    return stepped === undefined ? Promise.resolve() : ask(session, paths, 'back', stepped);
  }
  return {
    undone,
    /** Which steps lead anywhere as `viewed` stands, by what is `known` of where. */
    leads: (viewed: Viewed, known: StoodKnown) =>
      leads(viewed, steppedFrom(viewed), known, undone(viewed) !== undefined),
    /** The step `way` of `session`'s page, by the `paths` shown; settled once the page stands. */
    async step(session: BaseSession, paths: PathsShown, way: StepWay): Promise<void> {
      try {
        const stepped = way === 'back' ? undefined : steppedFrom(session.now);
        const came = stepped && (await ask(session, paths, way, stepped));
        if (way === 'back' || came === 'nothingReturned') {
          await back(session, paths);
        }
      } catch (error) {
        session.say(thrownMessage(error));
      }
    },
  };
}

/**
 * The steps of `session`'s page, each with whether it leads anywhere; `paths` are those the
 * person asked to see: what a step stands on, and goes out to, and `places` those held of the run.
 */
export function useStepping(session: BaseSession, paths: PathsShown, places: PlacesHeld) {
  const { now } = session;
  const [steps] = useState(pageSteps);
  const stepped = steppedFrom(now);
  const then = lookedAt(now) && { place: stepped?.from };
  const { stack } = useStackThere(session, stepped?.of, then, paths);
  const isCalled = stack?.stack[0]?.isWaitedFor === true;
  return {
    step: (way: StepWay) => {
      steps.step(session, paths, way);
    },
    leads: steps.leads(now, { isCalled, places }),
  };
}
