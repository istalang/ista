/**
 * Where a step of the person's stands, over what a run told so far (docs/arch/playground.md,
 * Stepping): the rule of one stream (../../history/steps/stepping.ts) over the run's moments and
 * its record, given as the place a page looks at. A step let run is asked again as the run goes on,
 * so what already ran and what is run by the step are stepped alike.
 *
 * - **A place is a moment and a step it owns** (../../history/stretches.ts `ownerOf`). Where the
 *   moment stands on the very line, with nothing run between, it is the place, its save with it.
 *   A step with no owner yet is of the present: its place is the newest of its stream.
 * - **Another context's next line** is the first of the next stretch that is of another track and
 *   ran one: a wait resumed inside the line it was on, to wait again, shows nothing new. A
 *   library's lines count only where they are stepped into.
 * - **A context's lines and its jobs' are walked as one** (the canvas, A job's work): a step lands
 *   in its own stream by the rule of one stream, or on the nearest line another stream of its
 *   track ran, whichever the run came to first; back, whichever it came to last. So a step from a
 *   `delegate` goes into the job's lines, and from a job's last back to its context's. A block
 *   handed to the `delegate` is the job's to run, and its first step is where a step into lands,
 *   as in any block: among the call's own words, and a place of its own all the same.
 *   Never, over, out or back, into a job the line gone over delegated, itself or by what it
 *   calls: a line is run whole, its jobs with it, and only a step into enters them. Nor, over or
 *   out, into any job at all: a line that awaits the future of a job delegated lines before is
 *   gone over to the next line of the one stepping (the human's ruling). Back does enter one that
 *   ran between: it is where the track last stood.
 *   Nor to a line behind the place looked at (`StepAsked.after`): a context stepped from where
 *   it waits goes on by its own wait, whatever its job ran since it stood there.
 * - **A step into enters a context it makes** (the lead's ruling, for the human): a call whose
 *   block another context runs (`runtime.once("k") { … }`) is entered at that block's first step
 *   where this track made the context past the place stood at, and the run came to it before the
 *   next line of the one stepping. One made before is passed, as over and out pass both.
 * - **The stream stepped in is the one the place stood on is of,** where that is of the track
 *   asked for: a step that landed in a job goes on from there in the job, whoever is selected.
 * - **A job that has begun no line** has no line of its own to fall back on, as a start has (a
 *   library's function started by hand): its first is the track's next from where it began, a
 *   library's only where asked. Most jobs of a library are its own code throughout.
 */

import { among, lastMomentOf, placesOf, stoodAtEnd, stoodFrom } from '../../history/places.ts';
import type { FrameOf } from '../../history/steps/calls-told.ts';
import {
  type Stand,
  type StepOutline,
  standStoodOn,
  standStoppedOn,
  standsOf,
  standsShown,
} from '../../history/steps/stands.ts';
import { type StoodOn, stepLanded } from '../../history/steps/stepping.ts';
import {
  type Moment,
  ownerOf,
  type Stretch,
  stepsOwned,
  stretchesOf,
  stretchOf,
} from '../../history/stretches.ts';
import {
  besideOnTrack,
  nextStretch,
  ofAnotherTrack,
  onTrack,
  stretchBefore,
} from '../../history/track-stretches.ts';
import type { StepAsked, StepWay, StretchPlaces } from '../../protocol/page-commands.ts';
import {
  type JobNamed,
  type RanBy,
  ranOf,
  sameTrack,
  streamOf,
  trackOf,
} from '../../protocol/ran-by.ts';
import type { PathsShown } from '../../protocol/seen/paths-shown.ts';
import type { Place } from '../../protocol/seen/place.ts';

interface Seams {
  /** Every moment told of the run, by its number. */
  readonly moments: () => readonly Moment[];
  /** The steps held of a stream, their values left out. */
  readonly outline: (stream: string) => readonly StepOutline[];
  /** The stack of a stream at a step, innermost first. */
  readonly stackAt: (stream: string, step: number) => readonly FrameOf[];
  /** The last step a job's context had run of its own as it delegated the job. */
  readonly delegatedAfter: (job: JobNamed) => number | undefined;
  /** What of the program made a context; none of one a start of the session's made. */
  readonly madeBy: (context: string) => RanBy | undefined;
}

/** The steps of a stream a step runs whole: from the first, up to and not `to`. */
interface Steps {
  readonly from: number;
  readonly to: number;
}

/**
 * What `way` runs whole of its own stream, from `standing` to the step `landed` on: the line
 * stood on and all it calls, or back, the line come to and the line stood on as far as it had run
 * by then (stood where it returned, its jobs are behind it as the come-to line's are). Into runs
 * nothing whole.
 */
function ranWhole(way: StepWay, standing: StoodOn, landed: number | undefined): Steps | undefined {
  const stood = standing.stand?.step ?? 0;
  if (way === 'into') {
    return undefined;
  }
  return way === 'back'
    ? { from: landed ?? stood, to: Math.max(stood, standing.after + 1) }
    : { from: stood, to: landed ?? Number.POSITIVE_INFINITY };
}

/** A stand another stream began, as a step looks for one. */
interface StandSought extends Pick<StepAsked, 'paths'> {
  readonly of: (stream: string) => boolean;
  /** The moment it is sought past, or with `back` before. */
  readonly moment: number;
  readonly back?: boolean;
}

const nowhere: StoodOn = { stand: undefined, after: -1, stack: [] };

/** A step in one stream of a track: where it stood, and the step of that stream it landed on. */
interface OwnStep {
  readonly way: StepWay;
  readonly stream: string;
  readonly standing: StoodOn;
  readonly landed: number | undefined;
}

export class PlacesStepped {
  readonly #seams: Seams;

  constructor(seams: Seams) {
    this.#seams = seams;
  }

  /** Where `asked` stands, by what ran so far; none where nothing that did is it. */
  of(asked: StepAsked): Place | undefined {
    const { way, of, from, paths } = asked;
    if (way === 'context') {
      return this.#standOf({ of: ofAnotherTrack(of), moment: from?.moment ?? -1, paths });
    }
    const stream = streamOf(this.stoodBy(asked));
    const steps = this.#seams.outline(stream);
    const standing = this.#standing(stream, steps, from);
    if (standing === nowhere && way !== 'back' && 'job' in ranOf(stream)) {
      const began = from ?? this.#seams.moments().find((each) => each.stream === stream);
      return began && this.#standOf({ of: onTrack(of), moment: began.moment - 1, paths });
    }
    const landed = stepLanded(steps, standing, way, paths);
    const stands = standsShown(steps, paths);
    const own = landed === undefined ? undefined : this.#placeAt(stream, stands, landed);
    const beside = this.#beside(asked, { way, stream, standing, landed });
    if (own === undefined || beside === undefined) {
      return own ?? beside;
    }
    // Two streams share no moment, so their places are in the order of their moments.
    return own.moment < beside.moment === (way === 'back') ? beside : own;
  }

  /** The nearest stand another stream of the track began, for the step `own` of one (the banner). */
  #beside(
    { from, after, paths }: StepAsked,
    { way, stream, standing, landed }: OwnStep,
  ): Place | undefined {
    if (from === undefined) {
      return undefined;
    }
    const back = way === 'back';
    const isBeside = besideOnTrack(ranOf(stream));
    const whole = ranWhole(way, standing, landed);
    // Forward, only a step into enters a job: over and out come to a line of the one stepping,
    // or from a job's end to its context's.
    const enters = back || way === 'into';
    const isMade = way === 'into' ? this.#madeAfter(stream, from.moment) : () => false;
    return this.#standOf({
      of: (each) =>
        isMade(each) ||
        (isBeside(each) &&
          (enters || !('job' in ranOf(each))) &&
          !this.#isDelegatedIn(each, stream, whole)),
      moment: back ? from.moment : Math.max(from.moment, after?.moment ?? -1),
      paths,
      back,
    });
  }

  /**
   * Whether a stream is of a context that the track of `stream` made past the moment numbered
   * `moment` (the banner): its own, or a job's of it.
   */
  #madeAfter(stream: string, moment: number): (each: string) => boolean {
    const maker = ranOf(stream);
    const made = new Map<string, boolean>();
    const isMade = (context: string): boolean => {
      const by = this.#seams.madeBy(context);
      const own = streamOf({ context });
      const began = this.#seams.moments().find((each) => each.stream === own);
      return (
        by !== undefined && sameTrack(by, maker) && began !== undefined && began.moment > moment
      );
    };
    return (each) => {
      const track = trackOf(ranOf(each));
      if (!('context' in track)) {
        return false;
      }
      const known = made.get(track.context) ?? isMade(track.context);
      made.set(track.context, known);
      return known;
    };
  }

  /** Whether `job` is a stream of a job that `stream`, its context's own, delegated within `steps`. */
  #isDelegatedIn(job: string, stream: string, steps: Steps | undefined): boolean {
    const by = ranOf(job);
    if (steps === undefined || !('job' in by) || stream !== streamOf(trackOf(by))) {
      return false;
    }
    const after = this.#seams.delegatedAfter(by.job);
    return after !== undefined && after >= steps.from && after < steps.to;
  }

  /**
   * Whose stream `asked` steps in: that of the place stood on, where it is of the track asked
   * for, a job's of the context selected or the context's of a job's.
   */
  stoodBy({ of, from }: Pick<StepAsked, 'of' | 'from'>): RanBy {
    const stream = from && this.#seams.moments()[from.moment]?.stream;
    return stream !== undefined && onTrack(of)(stream) ? ranOf(stream) : of;
  }

  /** Every place of the stretches that a moment after the one numbered `after` is of. */
  all(asked: { readonly after: number; readonly paths: PathsShown }): readonly StretchPlaces[] {
    return placesOf(this.#seams.moments(), this.#seams.outline, asked);
  }

  /** The newest place of `stream`; none with nothing told of it. */
  newest(stream: string): Place | undefined {
    const last = lastMomentOf(this.#seams.moments(), stream);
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
    const stand =
      from?.step === undefined ? standStoppedOn(standsOf(ran), moment?.site) : standStoodOn(ran);
    return { stand, after, stack: stand === undefined ? [] : this.#stackOf(stream, stand) };
  }

  /**
   * The stack of the frame `stand` is stood in, innermost first: at a call stood on, what its
   * step holds but the frame the call began, which a place standing before the call has not.
   */
  #stackOf(stream: string, stand: Stand): readonly FrameOf[] {
    const stack = this.#seams.stackAt(stream, stand.step);
    const from = stack.findIndex(({ frame }) => frame === stand.frame);
    return from === -1 ? stack : stack.slice(from);
  }

  /** The place of the step `step` of `stream` (the banner), `stands` those a step may stand on. */
  #placeAt(stream: string, stands: readonly Stand[], step: number): Place | undefined {
    const owner = ownerOf(this.#seams.moments(), stream, step);
    if (owner?.step === undefined) {
      return this.newest(stream);
    }
    const { step: stopped } = owner;
    const ran = stands.filter((stand) => stand.step <= stopped);
    const isWhereItStops =
      step >= stoodFrom(ran, owner) && ran.some((stand) => stand.step === step);
    return isWhereItStops ? this.#stoppedAt(owner) : { moment: owner.moment, step };
  }

  /** The last moment of the stretch `owner` is of: its save, where it saved. */
  #stoppedAt(owner: Moment): Place {
    const stretch = stretchOf(stretchesOf(this.#seams.moments()), owner.moment);
    return { moment: (stretch && stoodAtEnd(stretch))?.moment ?? owner.moment };
  }

  /**
   * The first stand of the next stretch, of the streams `of` says, that began one past the moment
   * numbered `moment`; with `back`, the last stand of the last such stretch before it.
   */
  #standOf({ of, moment, paths, back = false }: StandSought): Place | undefined {
    const stretches = stretchesOf(this.#seams.moments());
    const owned = stepsOwned(stretches);
    const streams = new Map<string, readonly Stand[]>();
    const begun = (stretch: Stretch) => {
      const stood =
        streams.get(stretch.stream) ?? standsShown(this.#seams.outline(stretch.stream), paths);
      streams.set(stretch.stream, stood);
      return among(stood, owned.get(stretch));
    };
    const sought = { of, ran: (stretch: Stretch) => begun(stretch).length > 0 };
    const found = back
      ? stretchBefore(stretches, moment, sought)
      : nextStretch(stretches, moment, sought);
    const stand = found === undefined ? undefined : begun(found).at(back ? -1 : 0);
    return found === undefined || stand === undefined
      ? undefined
      : this.#placeAt(found.stream, streams.get(found.stream) ?? [], stand.step);
  }
}
