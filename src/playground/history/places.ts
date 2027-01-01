/**
 * Every place of what ran (docs/arch/playground.md, Stepping): what the timeline's line is moved
 * over, and so where a step stands.
 *
 * - **Wherever a step over, into or out can land, there is a place** (steps/stepping.ts): each
 *   stand begun (steps/stands.ts), none twice running in one frame, where it first began; and where
 *   a call returned to a stand that waits for it. The stands of a path only where `paths` shows it,
 *   as a step into stops at them.
 * - **A step where its stream stopped is that stop's place,** its save with it: nothing a person
 *   steps through ran between, so standing at either is the same: the last stand begun, where
 *   the stop is on its lines. What a path not shown ran between is part of the stand that called
 *   it.
 * - What set a stretch going is a place too, but for a beginning, which stands on no line.
 * - **A stop in a path not shown is a place where a shown line called what stopped,** which it
 *   stands on (steps/stops.ts `linesStoppedOn`), and no place where none did: a hidden path is
 *   never stood on, a return and a failure no more than a wait.
 */

import { lastIndexAtMost } from '../../foundation/structures/collections/sorted.ts';
import type { StretchPlaces } from '../protocol/page-commands.ts';
import type { PathsShown } from '../protocol/seen/paths-shown.ts';
import type { Place } from '../protocol/seen/place.ts';
import { type CallsTold, callsIn } from './steps/calls-told.ts';
import { isOnLinesOf } from './steps/spots.ts';
import { type Stand, type StepOutline, standsShown } from './steps/stands.ts';
import { isBegunAgain, waitedBy } from './steps/stepping.ts';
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
 * The step from which `stop`'s stream stood on the stand it stopped on, nothing else begun since,
 * by `stands`, those a step may stand on (`standsShown`) that it ran up to there; after every step
 * where the last stand begun is not the one the stop is on.
 */
export function stoodFrom(stands: readonly Stand[], stop: Moment): number {
  const last = stands.at(-1);
  if (last === undefined || !isOnLinesOf(last.site, stop.site)) {
    return Number.POSITIVE_INFINITY;
  }
  const other = stands.findLastIndex((stand) => !isBegunAgain(stand, last));
  return stands[other + 1]?.step ?? Number.POSITIVE_INFINITY;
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
    const its = {
      stood: among(landing.stood, owned.get(stretch)),
      landable: among(landing.landable, owned.get(stretch)),
    };
    return [
      {
        moment: first.moment,
        ran: its.stood.length > 0,
        places: [
          ...stoodOn(going),
          ...(stop === undefined
            ? []
            : apartFrom(stop, its).map(({ step }) => ({ moment: stop.moment, step }))),
          ...(stop === undefined ? [] : stoodOn(last)),
        ],
      },
    ];
  });
}

/** What is read of a stream for its places, each in the order of its steps. */
interface Landing {
  /** The stands begun a step may stand on. */
  readonly stood: readonly Stand[];
  readonly landable: readonly { readonly step: number }[];
  /** The line a stop of it stands on, by the paths shown. */
  readonly lineOf: ReturnType<typeof linesStoppedOn>;
}

/** The `landable` steps of `stop`'s stretch that are places apart from it, `stood` the stands it began. */
function apartFrom(
  stop: Moment,
  { stood, landable }: Pick<Landing, 'stood' | 'landable'>,
): Landing['landable'] {
  const atStop = stoodFrom(stood, stop);
  const isStand = new Set(stood.map(({ step }) => step));
  return landable.filter(({ step }) => !(step >= atStop && isStand.has(step)));
}

/** The last of `moments` that is `stream`'s, among those numbered `upTo` at most; none with nothing told of it by then. */
export const lastMomentOf = (
  moments: readonly Moment[],
  stream: string,
  upTo: number = moments.length - 1,
): Moment | undefined => moments.findLast((each) => each.stream === stream && each.moment <= upTo);
