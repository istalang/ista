/**
 * Where a step of the person's stands, over what a run told so far (docs/arch/playground.md,
 * Stepping): the rule of one stream (../../../history/steps/stepping.ts) over the run's moments and
 * its record, given as the place a page looks at. A step let run is asked again as the run goes on,
 * so what already ran and what is run by the step are stepped alike.
 *
 * - **A place is a moment and a step it owns** (../../../history/stretches.ts `ownerOf`). Where the
 *   moment stands on the very line, with nothing run between, it is the place, its save with it.
 *   A step with no owner yet is of the present: its place is the newest of its stream.
 * - **A context's lines and its jobs' are walked as one** (the canvas, A job's work): a step lands
 *   in its own stream by the rule of one stream, or on the nearest line another stream of its
 *   track ran, whichever the run came to first; back, whichever it came to last. So a step from a
 *   `delegate` goes into the job's lines, and from a job's last back to its context's next
 *   place, the line that awaited it woken, as a call returns to its line. A block
 *   handed to the `delegate` is the job's to run, and its first step is where a step into lands,
 *   as in any block: among the call's own words, and a place of its own all the same.
 *   Never, over, out or back, into a job the line gone over delegated, itself or by what it
 *   calls: a line is run whole, its jobs with it, and only a step into enters them. Nor, over or
 *   out, into any job at all: a line that awaits the future of a job delegated lines before is
 *   gone over to the next line of the one stepping (the human's ruling).
 * - **Back is where a step over comes from,** found by the step over itself, the one rule, never
 *   by one of its own: of the places before the one stood on, the nearest from which a step
 *   over comes to it, at the place its stand began where that stand has several (a call that
 *   returned to it). Looked for in the stream stood in alone: never in a job's for its
 *   context, which a step over passes whole (the human's ruling). Rejected: the
 *   rule read the other way, case by case (the stream's last stop, a frame resumed after its
 *   caller went on, a job between), which missed what each new shape of run added.
 *   Where no step over comes (a function's first line, a place past its stand, nothing near
 *   enough) it is the stand before by the rule of one stream, and from the first stand of a job
 *   or a context the stand that began it, in the lane that did, where a step into enters it.
 *   A start, which no line began, has the place before of its own stream: a wait on the line
 *   stood on, where that is its only line.
 *   **From where a call returned to its stand it is back from where that stand began** (the
 *   human's ruling: a step back never shows the words it left): a step out came there, no
 *   step over, and the stand about to run shows all the stand returned to does; with nothing
 *   before that stand, the first line of a start, it is that stand all the same, which a step
 *   back into goes on from. Only where a
 *   stream stopped past its stand is that stand, about to run, the place before: a step over
 *   from it is what runs to the stop, which is told from it by what it awaits or gave back.
 * - **Back into is the last place inside what returned** to the place stood on: to the stand
 *   stood on, where the place is past its beginning (a call returned to it, it woke from what it
 *   awaited), or to the stand before it of the same frame, the line the function ran before.
 *   What returned to a stand is the call it made that its frame waited for, by the rule of
 *   one stream (`lastCalledBy`), and each context and job it began or awaited, as a step
 *   into enters them (`begunBy`, stands-begun.ts), that had ended by the place stood on
 *   (`hadEndedBy`): one that runs on still has returned nothing. Of them the place the run came
 *   to last, so it is the other lane where a job or a context returned. None where nothing
 *   did, or from a callee's first line: a step back is all there is, which the page takes.
 * - **A step forward lands on no line behind the place looked at** (`StepAsked.after`): a
 *   context stepped from where it waits goes on by its own wait, whatever its job ran since.
 * - **A step into enters what its stand begins** (the human's ruling): a stand that begins or
 *   awaits a context or a job which had not begun by the place stood at is entered at the
 *   first stand that context or job begins, however many lines of the one stepping ran before
 *   it did. So `runtime.once("k") f()` and `runtime.delegate f()` are entered, with a block or
 *   without, awaited or kept for later, each turn of a loop into its own; and so is the `await`
 *   of one made lines before that has yet to begin. What a stand begins is what the run says
 *   the futures of the calls it made are of (`Seams.begun`: `runtime.once` and `delegate`
 *   say so in the record), never a future it merely holds or hands on; what it awaits is what
 *   its stream stopped on there. Where the stand's
 *   own call is of code shown, that is entered first, as any call's. One that began before the
 *   place stood at is passed, as over and out pass all of them. One that has not begun is
 *   waited for while the run goes on, and given up for the next line of the one stepping where
 *   it ran with no stand shown, or nothing is left to let it begin.
 * - **The stream stepped in is the one the place stood on is of,** where that is of the track
 *   asked for: a step that landed in a job goes on from there in the job, whoever is selected.
 * - **A job that has begun no line** has no line of its own to fall back on, as a start has (a
 *   library's function started by hand): its first is the track's next from where it began, a
 *   library's only where asked. Most jobs of a library are its own code throughout.
 */

import {
  among,
  lastMomentOf,
  type PlaceSought,
  placeNearest,
  placesOf,
  stoodAtEnd,
  stoodAtStop,
} from '../../../history/places.ts';
import type { FrameOf } from '../../../history/steps/calls-told.ts';
import {
  type Stand,
  type StepOutline,
  standStoppedOn,
  standsBy,
  standsOf,
  standsShown,
} from '../../../history/steps/stands.ts';
import {
  lastCalledBy,
  type StoodOn,
  stepLanded,
  type WayInStream,
} from '../../../history/steps/stepping.ts';
import { standStoodAt } from '../../../history/steps/stood-on.ts';
import { isStoodOn, linesStoppedOn } from '../../../history/steps/stops.ts';
import {
  type Moment,
  ownerOf,
  type Stretch,
  stepsOwned,
  stretchesOf,
  stretchOf,
} from '../../../history/stretches.ts';
import {
  besideOnTrack,
  nextStretch,
  onTrack,
  stretchBefore,
} from '../../../history/track-stretches.ts';
import type { StepAsked, StepForward, StretchPlaces } from '../../../protocol/page-commands.ts';
import { type RanBy, ranOf, streamOf, trackOf } from '../../../protocol/ran-by.ts';
import type { PathsShown } from '../../../protocol/seen/paths-shown.ts';
import { isPlaceBefore, isSamePlace, type Place } from '../../../protocol/seen/place.ts';
import { type InStream, nowhere, type OwnStep, ranWhole, wholeTo } from './own-step.ts';
import {
  type BegunAt,
  type BegunTold,
  begunAt,
  begunBy,
  hadEndedBy,
  isDelegatedIn,
} from './stands-begun.ts';

interface Seams extends BegunTold {
  /** The stack of a stream at a step, innermost first. */
  readonly stackAt: (stream: string, step: number) => readonly FrameOf[];
}

/**
 * How many places before the one stood on a step back looks through for where over comes from:
 * it is nearly always the place before, or the one before that, and a run has places without end.
 */
const placesSearched = 64;

/** A stand another stream began, as a step looks for one. */
interface StandSought extends Pick<StepAsked, 'paths'> {
  readonly of: (stream: string) => boolean;
  /** The moment it is sought past, or with `back` before. */
  readonly moment: number;
  readonly back?: boolean;
}

export class PlacesStepped {
  readonly #seams: Seams;

  constructor(seams: Seams) {
    this.#seams = seams;
  }

  /**
   * Where `asked` stands, by what ran so far; none where nothing that did is it. With `waits`
   * off, what its stand made and has not begun is not waited for: nothing is left to let it.
   */
  of(asked: StepAsked, waits = true): Place | undefined {
    const { way } = asked;
    if (way === 'backInto') {
      return this.#returnedAt(asked);
    }
    return way === 'back' ? this.#back(asked) : this.#forward({ ...asked, way }, waits);
  }

  /** Where a step back stands: where a step over comes from, else the stand before (the banner). */
  #back(asked: StepAsked): Place | undefined {
    return this.#overComesFrom(asked) ?? this.#before({ ...asked, way: 'back' });
  }

  /**
   * Where a step back into stands (the banner): the last place, before the one stood on, of
   * what returned to the stand stood on or to the one before it of its frame.
   */
  #returnedAt({ from, paths }: StepAsked): Place | undefined {
    const moments = this.#seams.moments();
    const stream = from && moments[from.moment]?.stream;
    if (from === undefined || stream === undefined) {
      return undefined;
    }
    const steps = this.#seams.outline(stream);
    const stood = this.#standing(stream, steps, from);
    const { stand } = stood;
    // The line before is the stand before of the frame stood in: a callee's first line has none.
    const before =
      stand &&
      standsShown(steps, paths).findLast(
        ({ step, frame }) => frame === stand.frame && step < stand.step,
      );
    const went = before && {
      stand: before,
      after: before.step,
      stack: this.#stackOf(stream, before),
    };
    // What returned to the stand stood on did so after all that returned to the one before.
    for (const standing of [stood, ...(went ? [went] : [])]) {
      const returned = this.#returnedTo(stream, standing, { from, after: stood.after }, paths);
      if (returned.length > 0) {
        return returned.reduce((last, place) => (isPlaceBefore(last, place) ? place : last));
      }
    }
    return undefined;
  }

  /**
   * The last place of each thing that returned to the stand `standing` of `stream` by the place
   * `from`, which stands after its step `after`: the call it made that its frame waited for, and
   * each context and job it began or awaited that had ended.
   */
  #returnedTo(
    stream: string,
    standing: StoodOn,
    { from, after }: { readonly from: Place; readonly after: number },
    paths: PathsShown,
  ): readonly Place[] {
    const steps = this.#seams.outline(stream);
    // All the stand ran whole, as a step over it runs, and of that what ran by the place stood on.
    const whole = wholeTo(stepLanded(steps, standing, 'over', paths));
    const called = lastCalledBy(steps, standing, Math.min(whole, after), paths);
    const lanes = begunBy(this.#seams, stream, standing, whole).filter((lane) =>
      hadEndedBy(this.#seams, lane, from.moment),
    );
    return [
      called === undefined ? undefined : this.#placeAt(stream, standsShown(steps, paths), called),
      ...lanes.map(({ of }) => this.#placeOf(of, { before: from, paths })),
    ].flatMap((place) => (place !== undefined && isPlaceBefore(place, from) ? [place] : []));
  }

  /** The place of the streams `of` says nearest `sought` (`placeNearest`), of every place of the run. */
  #placeOf(
    of: (stream: string) => boolean,
    { paths, ...sought }: PlaceSought & Pick<StepAsked, 'paths'>,
  ) {
    return placeNearest(this.all({ after: -1, paths }), this.#seams.moments(), of, sought);
  }

  /**
   * Where a step back stands from a place no step over comes to (the banner): the stand before
   * by the rule of one stream, and from the first of a job or a context the stand that began it.
   */
  #before(asked: InStream<'back'>): Place | undefined {
    const { stream, standing, landed } = this.#ownStep(asked);
    if (landed !== undefined) {
      const stands = standsShown(this.#seams.outline(stream), asked.paths);
      const before = this.#placeAt(stream, stands, landed);
      // Where a call returned to its stand, the rule of one stream says that stand's beginning.
      const isItsStand = asked.from?.step !== undefined && landed === standing.stand?.step;
      // With nothing before that stand, a function's first of a start, it is that stand all the same.
      return isItsStand && before ? (this.#back({ ...asked, from: before }) ?? before) : before;
    }
    const { from, paths } = asked;
    const began = begunAt(this.#seams, ranOf(stream));
    if (from === undefined || began !== undefined) {
      return began && from && this.#beganAt(began, from, paths);
    }
    // A start no stand is before on: the place before of its stream, a wait on the line stood on.
    const moments = this.#seams.moments();
    const places = this.all({ after: -1, paths }).flatMap((stretch) =>
      moments[stretch.moment]?.stream === stream ? stretch.places : [],
    );
    return places[places.findIndex((place) => isSamePlace(place, from)) - 1];
  }

  /**
   * The place before the one `asked` stands on from which a step over comes to it (the banner),
   * the nearest such among the last `placesSearched` of the stream stood in: never a job's for
   * its context, whose line a step over passes whole (the human's ruling; entering what returned
   * is the step back into's). None where no such place is, as at a function's or a job's first
   * line, or where it stands on no place.
   */
  #overComesFrom({ of, from, paths }: StepAsked): Place | undefined {
    if (from === undefined) {
      return undefined;
    }
    const moments = this.#seams.moments();
    const stream = streamOf(this.stoodBy({ of, from }));
    const places = this.all({ after: -1, paths }).flatMap((stretch) =>
      moments[stretch.moment]?.stream === stream ? stretch.places : [],
    );
    const stood = places.findIndex((place) => isSamePlace(place, from));
    const before = places.slice(Math.max(0, stood - placesSearched), Math.max(0, stood));
    const comesHere = (place: Place) => {
      const over = this.#forward({ way: 'over', of, from: place, paths }, false);
      return over !== undefined && isSamePlace(over, from);
    };
    const nearest = before.findLast(comesHere);
    // Of one stand's places, where it began and where its calls returned, the first: the line
    // about to run is what a step over went from.
    const stand = nearest && this.#standKey(nearest);
    return nearest && before.find((place) => this.#standKey(place) === stand && comesHere(place));
  }

  /** The stand the place `place` is on, with its stream: what tells one stand's places from another's. */
  #standKey(place: Place): string {
    const stream = this.#seams.moments()[place.moment]?.stream ?? '';
    const { stand } = this.#standing(stream, this.#seams.outline(stream), place);
    return `${stream} ${stand?.step}`;
  }

  /** Where the step forward `asked` stands, by what ran so far. */
  #forward(asked: InStream<StepForward>, waits: boolean): Place | undefined {
    const { of, from, paths } = asked;
    const own = this.#ownStep(asked);
    const { stream, standing, landed } = own;
    if (standing === nowhere && 'job' in ranOf(stream)) {
      const began = from ?? this.#seams.moments().find((each) => each.stream === stream);
      return began && this.#standOf({ of: onTrack(of), moment: began.moment - 1, paths });
    }
    const made = this.#madeAt(asked, own);
    if (made !== undefined && (made.place !== undefined || waits)) {
      return made.place;
    }
    const stands = standsShown(this.#seams.outline(stream), paths);
    const inOwn = landed === undefined ? undefined : this.#placeAt(stream, stands, landed);
    const beside = this.#beside(asked, own);
    if (inOwn === undefined || beside === undefined) {
      return inOwn ?? beside;
    }
    // Two streams share no moment, so their places are in the order of their moments.
    return beside.moment < inOwn.moment ? beside : inOwn;
  }

  /** Whether `asked` waits for what its stand made, which has not begun (the banner). */
  waitsForMade(asked: StepAsked): boolean {
    const { way } = asked;
    const made = way === 'into' ? this.#madeAt(asked, this.#ownStep({ ...asked, way })) : undefined;
    return made !== undefined && made.place === undefined;
  }

  /** The step `asked` is in the stream it steps in, by the rule of one stream. */
  #ownStep<Way extends WayInStream>(asked: InStream<Way>): OwnStep<Way> {
    const { way, from, paths } = asked;
    const stream = streamOf(this.stoodBy(asked));
    const steps = this.#seams.outline(stream);
    const standing = this.#standing(stream, steps, from);
    return { way, stream, standing, landed: stepLanded(steps, standing, way, paths) };
  }

  /** The next stand another stream of the track began, for the step forward `own` of one (the banner). */
  #beside(
    { from, after, paths }: StepAsked,
    { way, stream, standing, landed }: OwnStep<StepForward>,
  ): Place | undefined {
    if (from === undefined) {
      return undefined;
    }
    const isBeside = besideOnTrack(ranOf(stream));
    const whole = ranWhole(way, standing, landed);
    const since = Math.max(from.moment, after?.moment ?? -1);
    const inContext = (each: string) => isBeside(each) && !('job' in ranOf(each));
    if ('job' in ranOf(stream) && landed === undefined) {
      // From a job's end its context goes on at its next place: the line that awaited it, woken.
      return this.#placeOf(inContext, { after: { moment: since }, paths });
    }
    // Only a step into enters a job: over and out come to a line of the one stepping, or from a
    // job's end to its context's.
    return this.#standOf({
      of: (each) =>
        isBeside(each) &&
        (way === 'into' || !('job' in ranOf(each))) &&
        !isDelegatedIn(this.#seams, each, stream, whole),
      moment: since,
      paths,
    });
  }

  /**
   * The stand that made the call `began`, which a step into enters what it began from; where
   * none is shown, the last of its stream before `from`.
   */
  #beganAt({ stream, step }: BegunAt, from: Place, paths: PathsShown): Place | undefined {
    const stands = standsShown(this.#seams.outline(stream), paths);
    const stand = step === undefined ? undefined : stands.findLast((each) => each.step <= step);
    return stand === undefined
      ? this.#standOf({ of: (each) => each === stream, moment: from.moment, paths, back: true })
      : this.#placeAt(stream, stands, stand.step);
  }

  /**
   * Where a step into goes by what its stand begins (the banner): none where it begins nothing
   * to enter, else the first stand of what it begins, with no place while that has not begun.
   */
  #madeAt(
    { from, paths }: StepAsked,
    { way, stream, standing, landed }: OwnStep,
  ): { readonly place: Place | undefined } | undefined {
    const { stand } = standing;
    if (way !== 'into' || from === undefined || stand === undefined) {
      return undefined;
    }
    const steps = this.#seams.outline(stream);
    // Entered by its own code, a stand of a frame begun under the one stood on: the rule of one
    // stream says where.
    const stoodIn = new Set(standing.stack.map(({ frame }) => frame));
    const isEntered =
      landed !== undefined &&
      standsOf(steps).some((each) => each.step === landed && !stoodIn.has(each.frame));
    if (isEntered) {
      return undefined;
    }
    const moments = this.#seams.moments();
    for (const { of: isMade } of begunBy(this.#seams, stream, standing, wholeTo(landed))) {
      const told = moments.filter((each) => isMade(each.stream));
      if (!told.some((each) => each.moment <= from.moment)) {
        const place = this.#standOf({ of: isMade, moment: from.moment, paths });
        const hasRun = told.some((each) => each.step !== undefined);
        return place === undefined && hasRun ? undefined : { place };
      }
    }
    return undefined;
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

  /**
   * Where what `of` ran ended, by the `paths` shown: the last moment of its stream, or of its
   * track's where that is no place (a job of a library's function, returned inside it); none
   * where neither stands on a shown line (../../../history/steps/stops.ts `linesStoppedOn`).
   */
  ended(of: RanBy, paths: PathsShown): Place | undefined {
    const moments = this.#seams.moments();
    for (const stream of new Set([streamOf(of), streamOf(trackOf(of))])) {
      const last = lastMomentOf(moments, stream);
      if (last && isStoodOn(last, linesStoppedOn(this.#seams.outline(stream), paths))) {
        return { moment: last.moment };
      }
    }
    return undefined;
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
    const stand =
      from?.step === undefined
        ? standStoppedOn(standsBy(steps, after), moment?.site)
        : standStoodAt(steps, after);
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
    const isAtStop = stoodAtStop(owner, { steps: this.#seams.outline(stream), stands });
    return isAtStop(step) ? this.#stoppedAt(owner) : { moment: owner.moment, step };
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
