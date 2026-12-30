/**
 * Every place of what ran (docs/arch/playground.md, Stepping): what the timeline's line is moved
 * over, and so where a step stands.
 *
 * - **Wherever a step over, into or out can land, there is a place** (stepping.ts): each line begun,
 *   none twice running in one frame, where it first began; and where a call returned to a line that
 *   waits for it. A library's lines only with `libraries`, as a step into stops at them.
 * - **A step where its stream stopped is that stop's place,** its save with it: nothing ran
 *   between, so standing at either is the same.
 * - What set a stretch going is a place too, but for a beginning, which stands on no line.
 */

import type { Place } from '../protocol/page-commands.ts';
import { type CallsTold, callsIn } from './calls-told.ts';
import { isSameLine, type LineOf, linesOf, type StepOutline } from './lines.ts';
import { waitedBy } from './stepping.ts';
import { type Moment, momentsOf, type Stretch, stepsOwned, stretchesOf } from './stretches.ts';

/** The places of the stretch whose first moment is `moment`, in order. */
export interface StretchPlaces {
  readonly moment: number;
  readonly places: readonly Place[];
  /** Whether it began a line, a library's only where its places are asked for too. */
  readonly ran: boolean;
}

/** The last moment of `stretch`: where it is stood at, its save where it saved. */
export const stoodAtEnd = (stretch: Stretch): Moment | undefined => momentsOf(stretch).at(-1);

/** What set `stretch` going, where that is a place: none for a beginning, which stands on no line. */
export const placeGoing = ({ going }: Stretch): Moment | undefined =>
  going.find(({ what }) => what.kind !== 'began');

/**
 * The step from which `stop`'s stream stood on the line it stopped on, nothing else begun since, by
 * `lines`, those it ran up to there; after every step where the last line begun is another.
 */
export function stoodFrom(lines: readonly LineOf<StepOutline>[], stop: Moment): number {
  const other = lines.findLastIndex((line) => !isSameLine(line.site, stop.site));
  return lines[other + 1]?.step ?? Number.POSITIVE_INFINITY;
}

/** The lines `stretch`, one of `stretches`, began, by the `steps` held of its stream; a library's only with `libraries`. */
export function linesRan(
  { stop }: Stretch,
  {
    stretches,
    steps,
    libraries,
  }: {
    readonly stretches: readonly Stretch[];
    readonly steps: readonly StepOutline[];
    readonly libraries: boolean;
  },
): readonly LineOf<StepOutline>[] {
  const owned = stop && stepsOwned(stretches, stop.moment);
  return owned === undefined
    ? []
    : linesOf(steps).filter(
        ({ step, site }) =>
          step >= owned.from && step <= owned.to && (libraries || site.library !== true),
      );
}

/** The frames a step out ends, of those `lines` ran in. */
function framesLeft(lines: readonly LineOf<StepOutline>[], calls: CallsTold): ReadonlySet<number> {
  const stoodIn = new Set(lines.map(({ frame }) => frame));
  return new Set([...stoodIn].flatMap((frame) => waitedBy(frame, calls)?.called ?? []));
}

/** The steps of one stream a step can land on, in order, by all that is held of it. */
function stepsLandable(steps: readonly StepOutline[], libraries: boolean): readonly number[] {
  const lines = linesOf(steps).filter(({ site }) => libraries || site.library !== true);
  const left = framesLeft(lines, callsIn(steps));
  const begun = lines.filter((line, at) => {
    const before = lines[at - 1];
    return before?.frame !== line.frame || !isSameLine(before.site, line.site);
  });
  const returned = steps.filter(({ kind, frame }) => kind === 'return' && left.has(frame));
  return [...begun, ...returned].map(({ step }) => step).sort((one, other) => one - other);
}

/**
 * The places of every stretch of `moments` that a moment after the one numbered `after` is of;
 * `outline` gives the steps held of a stream.
 */
export function placesOf(
  moments: readonly Moment[],
  outline: (stream: string) => readonly StepOutline[],
  { after, libraries }: { readonly after: number; readonly libraries: boolean },
): readonly StretchPlaces[] {
  const stretches = stretchesOf(moments);
  const streams = new Map<
    string,
    { lines: readonly LineOf<StepOutline>[]; landable: readonly number[] }
  >();
  const read = (stream: string) => {
    const known = streams.get(stream);
    if (known !== undefined) {
      return known;
    }
    const steps = outline(stream);
    const made = { lines: linesOf(steps), landable: stepsLandable(steps, libraries) };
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
    const owned = stop && stepsOwned(stretches, stop.moment);
    const going = placeGoing(stretch);
    return [
      {
        moment: first.moment,
        ran: linesRan(stretch, { stretches, steps: outline(stream), libraries }).length > 0,
        places: [
          ...(going === undefined ? [] : [{ moment: going.moment }]),
          ...(stop === undefined || owned === undefined
            ? []
            : stepsIn(read(stream), stop, owned).map((step) => ({ moment: stop.moment, step }))),
          ...(stop === undefined ? [] : [{ moment: last.moment }]),
        ],
      },
    ];
  });
}

/** Of a stream's `landable` steps, those `owned` by `stop` that are places apart from it. */
function stepsIn(
  {
    lines,
    landable,
  }: { readonly lines: readonly LineOf<StepOutline>[]; readonly landable: readonly number[] },
  stop: Moment,
  { from, to }: { readonly from: number; readonly to: number },
): readonly number[] {
  const ran = lines.filter(({ step }) => step >= from && step <= to);
  const atStop = stoodFrom(ran, stop);
  const isLine = new Set(ran.map(({ step }) => step));
  return landable.filter(
    (step) => step >= from && step <= to && !(step >= atStop && isLine.has(step)),
  );
}
