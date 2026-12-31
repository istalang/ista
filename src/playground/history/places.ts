/**
 * Every place of what ran (docs/arch/playground.md, Stepping): what the timeline's line is moved
 * over, and so where a step stands.
 *
 * - **Wherever a step over, into or out can land, there is a place** (stepping.ts): each line begun,
 *   none twice running in one frame, where it first began; and where a call returned to a line that
 *   waits for it. A library's lines only with `libraries`, as a step into stops at them.
 * - **A step where its stream stopped is that stop's place,** its save with it: nothing a person
 *   steps through ran between, so standing at either is the same. What a library ran between
 *   counts where it is stepped into, and is part of the line that called it where it is not.
 * - What set a stretch going is a place too, but for a beginning, which stands on no line.
 */

import { lastIndexAtMost } from '../../foundation/structures/collections/sorted.ts';
import type { StretchPlaces } from '../protocol/page-commands.ts';
import { type CallsTold, callsIn } from './calls-told.ts';
import { isSameLine, type LineOf, linesStood, type StepOutline } from './lines.ts';
import { waitedBy } from './stepping.ts';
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
 * The step from which `stop`'s stream stood on the line it stopped on, nothing else begun since, by
 * `lines`, those a step may stand on (`linesStood`) that it ran up to there; after every step where the last line begun is another.
 */
export function stoodFrom(lines: readonly LineOf<StepOutline>[], stop: Moment): number {
  const other = lines.findLastIndex((line) => !isSameLine(line.site, stop.site));
  return lines[other + 1]?.step ?? Number.POSITIVE_INFINITY;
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

/** The frames a step out ends, of those `lines` ran in. */
function framesLeft(lines: readonly LineOf<StepOutline>[], calls: CallsTold): ReadonlySet<number> {
  const stoodIn = new Set(lines.map(({ frame }) => frame));
  return new Set([...stoodIn].flatMap((frame) => waitedBy(frame, calls)?.called ?? []));
}

/** The steps of one stream a step can land on, in order, by all that is held of it and the `lines` stood on. */
function stepsLandable(
  steps: readonly StepOutline[],
  lines: readonly LineOf<StepOutline>[],
): readonly { readonly step: number }[] {
  const left = framesLeft(lines, callsIn(steps));
  const begun = lines.filter((line, at) => {
    const before = lines[at - 1];
    return before?.frame !== line.frame || !isSameLine(before.site, line.site);
  });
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
  { after, libraries }: { readonly after: number; readonly libraries: boolean },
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
    const stood = linesStood(steps, libraries);
    const made = { stood, landable: stepsLandable(steps, stood) };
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
    const its = {
      stood: among(landing.stood, owned.get(stretch)),
      landable: among(landing.landable, owned.get(stretch)),
    };
    // What ran as the stream waited stopped it nowhere: with no line to stand on, it is no place.
    if (stop?.what.kind === 'ran' && its.stood.length === 0) {
      return [{ moment: first.moment, ran: false, places: [] }];
    }
    return [
      {
        moment: first.moment,
        ran: its.stood.length > 0,
        places: [
          ...(going === undefined ? [] : [{ moment: going.moment }]),
          ...(stop === undefined
            ? []
            : apartFrom(stop, its).map(({ step }) => ({ moment: stop.moment, step }))),
          ...(stop === undefined ? [] : [{ moment: last.moment }]),
        ],
      },
    ];
  });
}

/** What is read of a stream for its places, each in the order of its steps. */
interface Landing {
  /** The lines begun a step may stand on. */
  readonly stood: readonly LineOf<StepOutline>[];
  readonly landable: readonly { readonly step: number }[];
}

/** The `landable` steps of `stop`'s stretch that are places apart from it, `stood` the lines it began. */
function apartFrom(
  stop: Moment,
  { stood, landable }: Pick<Landing, 'stood' | 'landable'>,
): Landing['landable'] {
  const atStop = stoodFrom(stood, stop);
  const isLine = new Set(stood.map(({ step }) => step));
  return landable.filter(({ step }) => !(step >= atStop && isLine.has(step)));
}

/** The last of `moments` that is `stream`'s, among those numbered `upTo` at most; none with nothing told of it by then. */
export const lastMomentOf = (
  moments: readonly Moment[],
  stream: string,
  upTo: number = moments.length - 1,
): Moment | undefined => moments.findLast((each) => each.stream === stream && each.moment <= upTo);
