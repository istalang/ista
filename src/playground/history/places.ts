/**
 * Every place of what ran (docs/arch/playground.md, Stepping): what the timeline's line is moved
 * over, and so where a step stands.
 *
 * - **Wherever a step over, into or out can land, there is a place** (steps/stepping.ts): each
 *   stand begun (steps/stands.ts), none twice running in one frame, where it first began; and where
 *   a call returned to a stand that waits for it. The stands of a path only where `paths` shows it,
 *   as a step into stops at them.
 * - **A step where its stream stopped is that stop's place,** its save with it, which is no place
 *   of its own: nothing a person steps through ran between, so standing at either is the same
 *   (`stoodAtStop`, the one rule of it, for the places and for where a step lands alike). The last
 *   stand begun, where the stop is on its lines; and, where the stream returned, the return of
 *   the last call of the stand it returned on, since nothing is awaited there to tell the two
 *   apart. Where it stopped to wait, a call's return stays a place: the line about to wait,
 *   then waiting. What a path not shown ran between is part of the stand that called it.
 * - What set a stretch going is a place too, but for a beginning, which stands on no line, and
 *   for what was answered to a stream that then returned with no place between, on the line it
 *   was answered on: a job whose whole work is one call left to a host shows nothing between
 *   its answer and its return, so the two are one place, the return.
 * - **No two places one after another show the same** (the human's ruling): line and words,
 *   lane, stack and values, what is awaited. A place that would is not made here; nothing
 *   skips one afterwards.
 * - **A stop in a path not shown is a place where a shown line called what stopped,** which it
 *   stands on (steps/stops.ts `linesStoppedOn`), and no place where none did: a hidden path is
 *   never stood on, a return and a failure no more than a wait.
 */

import { lastIndexAtMost } from '../../foundation/structures/collections/sorted.ts';
import type { Site } from '../../runtime/observer/sites.ts';
import type { StretchPlaces } from '../protocol/page-commands.ts';
import type { PathsShown } from '../protocol/seen/paths-shown.ts';
import { isPlaceBefore, type Place } from '../protocol/seen/place.ts';
import { type CallsTold, callsIn } from './steps/calls-told.ts';
import { isOnLinesOf, isSameSpot } from './steps/spots.ts';
import {
  type Stand,
  type StepOutline,
  standStoppedOn,
  standsBy,
  standsShown,
  stepOf,
} from './steps/stands.ts';
import { isBegunAgain, waitedBy } from './steps/stepping.ts';
import { standReturnedTo } from './steps/stood-on.ts';
import { isStoodOn, linesStoppedOn } from './steps/stops.ts';
import {
  type Moment,
  momentsOf,
  type Steps,
  type Stretch,
  stepsOwned,
  stretchesOf,
} from './stretches.ts';

/** The last moment of `stretch`: where it is stood at, its save where it saved. */
export const stoodAtEnd = (stretch: Stretch): Moment | undefined => momentsOf(stretch).at(-1);

/** What set `stretch` going, where that is a place: none for a beginning, which stands on no line. */
export const placeGoing = ({ going }: Stretch): Moment | undefined =>
  going.find(({ what }) => what.kind !== 'began');

/**
 * What says whether a step of `stop`'s stream, one a step lands on, is where it stood at the stop
 * (the banner), read once for the stop, since every step of its stretch is asked: a stand from
 * the one it stopped on, nothing else begun since; or, the stream having returned, a call's
 * return to the stand it returned on with no stand begun since. `steps` is all held of the
 * stream and `stands` those of them a step may stand on (`standsShown`).
 */
export function stoodAtStop(
  stop: Moment,
  { steps, stands }: { readonly steps: readonly StepOutline[]; readonly stands: readonly Stand[] },
): (step: number) => boolean {
  const upTo = stop.step ?? -1;
  const lastAt = lastIndexAtMost(stands, stepOf, upTo);
  const last = stands[lastAt];
  // From the first of the last stand's beginnings, one after another, where the stop is on its lines.
  let firstAt = lastAt;
  while (last !== undefined && isBegunAgain(last, stands[firstAt - 1])) {
    firstAt -= 1;
  }
  const from =
    last !== undefined && isOnLinesOf(last.site, stop.site)
      ? (stands[firstAt]?.step ?? Number.POSITIVE_INFINITY)
      : Number.POSITIVE_INFINITY;
  const isStand = (step: number) => stands[lastIndexAtMost(stands, stepOf, step)]?.step === step;
  // Asked of a stream that returned alone: the stand it returned on is read at the first asking.
  let returnedOn: { readonly step: number | undefined } | undefined;
  const isReturnTo = (step: number): boolean => {
    returnedOn ??= { step: standStoppedOn(standsBy(steps, upTo), stop.site)?.step };
    const at = lastIndexAtMost(steps, stepOf, step);
    const returnedTo = steps[at]?.step === step ? standReturnedTo(steps, at) : undefined;
    return returnedTo !== undefined && returnedTo.step === returnedOn.step;
  };
  return (step) => {
    if (isStand(step)) {
      return step >= from;
    }
    return stop.what.kind === 'returned' && (last?.step ?? -1) < step && isReturnTo(step);
  };
}

/** Those of `numbered`, in the order of their steps, that are among `steps`: found, never gone over, since each stretch asks. */
export function among<Numbered extends { readonly step: number }>(
  numbered: readonly Numbered[],
  steps: Steps | undefined,
): readonly Numbered[] {
  if (steps === undefined) {
    return [];
  }
  const after = (step: number) => lastIndexAtMost(numbered, (each) => each.step, step) + 1;
  return numbered.slice(after(steps.from - 1), after(steps.to));
}

/** The frames a step out ends, of those `stands` are stood in, by the `paths` shown. */
function framesLeft(
  stands: readonly Stand[],
  calls: CallsTold,
  paths: PathsShown,
): ReadonlySet<number> {
  const stoodIn = new Set(stands.map(({ frame }) => frame));
  return new Set([...stoodIn].flatMap((frame) => waitedBy(frame, calls, paths)?.called ?? []));
}

/** The steps of one stream a step can land on, in order, by all that is held of it and the `stands` stood on. */
function stepsLandable(
  steps: readonly StepOutline[],
  stands: readonly Stand[],
  paths: PathsShown,
): readonly { readonly step: number }[] {
  const left = framesLeft(stands, callsIn(steps), paths);
  const begun = stands.filter((stand, at) => !isBegunAgain(stand, stands[at - 1]));
  const returned = steps.filter(({ kind, frame }) => kind === 'return' && left.has(frame));
  return [...begun, ...returned].sort((one, other) => one.step - other.step);
}

/**
 * The places of every stretch of `moments` that a moment after the one numbered `after` is of;
 * `outline` gives the steps held of a stream.
 */
export function placesOf(
  moments: readonly Moment[],
  outline: (stream: string) => readonly StepOutline[],
  { after, paths }: { readonly after: number; readonly paths: PathsShown },
): readonly StretchPlaces[] {
  const stretches = stretchesOf(moments);
  const owned = stepsOwned(stretches);
  const streams = new Map<string, Landing>();
  const read = (stream: string): Landing => {
    const known = streams.get(stream);
    if (known !== undefined) {
      return known;
    }
    const steps = outline(stream);
    const stood = standsShown(steps, paths);
    const made = {
      steps,
      stood,
      landable: stepsLandable(steps, stood, paths),
      lineOf: linesStoppedOn(steps, paths),
    };
    streams.set(stream, made);
    return made;
  };
  return stretches.flatMap((stretch): StretchPlaces[] => {
    const [first] = momentsOf(stretch);
    const last = stoodAtEnd(stretch);
    if (first === undefined || last === undefined || last.moment <= after) {
      return [];
    }
    const { stop, stream } = stretch;
    const going = placeGoing(stretch);
    const landing = read(stream);
    // A stop in a hidden path no shown line called is no place (steps/stops.ts `linesStoppedOn`).
    const stoodOn = (moment: Moment | undefined): Place[] =>
      moment !== undefined && isStoodOn(moment, landing.lineOf) ? [{ moment: moment.moment }] : [];
    const apart = stop === undefined ? [] : apartFrom(stop, landing, owned.get(stretch));
    // Answered, then returned on that very line with no place between: one place, the return.
    const isItsReturn =
      stop?.what.kind === 'returned' &&
      apart.length === 0 &&
      isSameLine(going && landing.lineOf(going), landing.lineOf(stop));
    return [
      {
        moment: first.moment,
        ran: among(landing.stood, owned.get(stretch)).length > 0,
        places: [
          ...(isItsReturn ? [] : stoodOn(going)),
          ...apart.map(({ step }) => ({ moment: stop?.moment ?? first.moment, step })),
          ...(stop === undefined ? [] : stoodOn(last)),
        ],
      },
    ];
  });
}

/** Whether two stops are shown on the same line and words, or both on none. */
const isSameLine = (one: Site | undefined, other: Site | undefined): boolean =>
  one === undefined ? other === undefined : isSameSpot(one, other);

/** What is read of a stream for its places, each in the order of its steps. */
interface Landing {
  /** All held of it. */
  readonly steps: readonly StepOutline[];
  /** The stands begun a step may stand on. */
  readonly stood: readonly Stand[];
  readonly landable: readonly { readonly step: number }[];
  /** The line a stop of it stands on, by the paths shown. */
  readonly lineOf: ReturnType<typeof linesStoppedOn>;
}

/** The steps a step lands on among `owned`, those of `stop`'s stretch, that are places apart from it (`stoodAtStop`). */
function apartFrom(stop: Moment, landing: Landing, owned: Steps | undefined): Landing['landable'] {
  const isAtStop = stoodAtStop(stop, { steps: landing.steps, stands: landing.stood });
  return among(landing.landable, owned).filter(({ step }) => !isAtStop(step));
}

/** The last of `moments` that is `stream`'s, among those numbered `upTo` at most; none with nothing told of it by then. */
export const lastMomentOf = (
  moments: readonly Moment[],
  stream: string,
  upTo: number = moments.length - 1,
): Moment | undefined => moments.findLast((each) => each.stream === stream && each.moment <= upTo);

/** A place sought beside one: the first after it, or the last before it. */
export type PlaceSought = { readonly after: Place } | { readonly before: Place };

/**
 * The place nearest `sought` of those `stretches` have whose stream `of` says, `moments` the
 * run's: a lane's return and a line woken, which begin no stand, among them.
 */
export function placeNearest(
  stretches: readonly StretchPlaces[],
  moments: readonly Moment[],
  of: (stream: string) => boolean,
  sought: PlaceSought,
): Place | undefined {
  const places = stretches
    .filter(({ moment }) => of(moments[moment]?.stream ?? ''))
    .flatMap((stretch) => stretch.places);
  return 'after' in sought
    ? places.find((place) => isPlaceBefore(sought.after, place))
    : places.findLast((place) => isPlaceBefore(place, sought.before));
}
