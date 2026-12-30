/**
 * Where a step of the person's stands, over what a run told so far (docs/arch/playground.md,
 * Stepping): the rule of one stream (../../history/stepping.ts) over the run's moments and its
 * record, given as the place a page looks at. A step let run is asked again as the run goes on,
 * so what already ran and what is run by the step are stepped alike.
 *
 * - **A place is a moment and a step it owns,** the first of its stream's at or after that step
 *   (contracts.md, 7.3). Where the moment stands on the very line, with nothing run between, it is
 *   the place, its save with it: the newest line of a stream is where the stream stands.
 * - **Another context's next line** is of the next moment that is another stream's: the first
 *   line of the person's in the stretch it is of, or where that stretch stopped, a library's
 *   alone having run.
 */

import type { FrameOf } from '../../history/calls-told.ts';
import {
  isSameLine,
  type LineOf,
  lineStoodOn,
  lineStoppedOn,
  linesOf,
  type StepOutline,
} from '../../history/lines.ts';
import { type StoodOn, stepLanded } from '../../history/stepping.ts';
import {
  type Moment,
  momentsOf,
  nextOfAnother,
  type Stretch,
  stepsOwned,
  stretchesOf,
  stretchOf,
} from '../../history/stretches.ts';
import type { Place, StepAsked } from '../../protocol/page-commands.ts';
import { streamOf } from '../../protocol/ran-by.ts';

interface Seams {
  /** Every moment told of the run, by its number. */
  readonly moments: () => readonly Moment[];
  /** The steps held of a stream, their values left out. */
  readonly outline: (stream: string) => readonly StepOutline[];
  /** The stack of a stream at a step, innermost first. */
  readonly stackAt: (stream: string, step: number) => readonly FrameOf[];
}

const nowhere: StoodOn = { line: undefined, after: -1, stack: [] };

export class PlacesStepped {
  readonly #seams: Seams;

  constructor(seams: Seams) {
    this.#seams = seams;
  }

  /** Where `asked` stands, by what ran so far; none where nothing that did is it. */
  of(asked: StepAsked): Place | undefined {
    const { way, of, from, libraries } = asked;
    if (way === 'context') {
      return this.#another(streamOf(of), from);
    }
    const stream = streamOf(of);
    const steps = this.#seams.outline(stream);
    const step = stepLanded(steps, this.#standing(stream, steps, from), way, libraries);
    return step === undefined ? undefined : this.#placeAt(stream, steps, step);
  }

  /**
   * The very step `step` of `stream`, a line's as it begins, where its stream stops on it too: the
   * moment beside it is of the line done. None where the moments told have not come to it.
   */
  ofStep(stream: string, step: number): Place | undefined {
    const owner = this.#owner(stream, step);
    return owner && { moment: owner.moment, step };
  }

  /** The newest place of `stream`; none with nothing told of it. */
  newest(stream: string): Place | undefined {
    const last = this.#seams.moments().findLast((moment) => moment.stream === stream);
    return last && { moment: last.moment };
  }

  /** Where `from` stands in `stream`, `steps` those held of it. */
  #standing(stream: string, steps: readonly StepOutline[], from: Place | undefined): StoodOn {
    const moment = from && this.#seams.moments()[from.moment];
    const after = from?.step ?? moment?.step;
    if (after === undefined) {
      return nowhere;
    }
    const ran = steps.filter(({ step }) => step <= after);
    const line =
      from?.step === undefined ? lineStoppedOn(linesOf(ran), moment?.site) : lineStoodOn(ran);
    return {
      line,
      after,
      stack: line === undefined ? [] : this.#seams.stackAt(stream, line.step),
    };
  }

  /** The moment whose stretch the step `step` of `stream` is in. */
  #owner(stream: string, step: number): Moment | undefined {
    return this.#seams
      .moments()
      .find(
        (moment) => moment.stream === stream && moment.step !== undefined && moment.step >= step,
      );
  }

  /** The place of the step `step` of `stream` (the banner). */
  #placeAt(stream: string, steps: readonly StepOutline[], step: number): Place | undefined {
    const owner = this.#owner(stream, step);
    if (owner?.step === undefined) {
      return this.newest(stream);
    }
    const { step: stopped, site } = owner;
    const line = linesOf(steps).find((each) => each.step === step);
    const isWhereItStops =
      line !== undefined &&
      isSameLine(line.site, site) &&
      linesOf(steps).every(
        (each) => each.step <= step || each.step > stopped || isSameLine(each.site, site),
      );
    return isWhereItStops ? this.#stoppedAt(owner) : { moment: owner.moment, step };
  }

  /** The last moment of the stretch `owner` is of: its save, where it saved. */
  #stoppedAt(owner: Moment): Place {
    const stretch = stretchOf(stretchesOf(this.#seams.moments()), owner.moment);
    const last = stretch && momentsOf(stretch).at(-1);
    return { moment: last?.moment ?? owner.moment };
  }

  /** The next that another stream than `stream` ran after `from`; none where none did. */
  #another(stream: string, from: Place | undefined): Place | undefined {
    const moments = this.#seams.moments();
    const next = nextOfAnother(moments, stream, from?.moment ?? -1);
    const stretches = stretchesOf(moments);
    const stretch = next && stretchOf(stretches, next.moment);
    if (next === undefined || stretch === undefined) {
      return undefined;
    }
    const steps = this.#seams.outline(stretch.stream);
    const [first] = ownLines(stretch, stretches, steps);
    return first === undefined
      ? { moment: (momentsOf(stretch).at(-1) ?? next).moment }
      : this.#placeAt(stretch.stream, steps, first.step);
  }
}

/** The lines of the person's `stretch` ran. */
function ownLines(
  { stop }: Stretch,
  stretches: readonly Stretch[],
  steps: readonly StepOutline[],
): readonly LineOf<StepOutline>[] {
  const owned = stop && stepsOwned(stretches, stop.moment);
  return owned === undefined
    ? []
    : linesOf(steps).filter(
        ({ step, site }) => step >= owned.from && step <= owned.to && site.library !== true,
      );
}
