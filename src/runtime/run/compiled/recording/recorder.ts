/**
 * What one run tells of itself into its stream (recording.ts), called by a recording build's code
 * (codegen/instructions/recording.ts, as `rec`) and by the run where a call begins or ends outside
 * that code: an async call's resumption and end (executions/executions.ts), an extern's call
 * (externs.ts).
 *
 * - **Which frames are told.** The person's, always. A library frame when the person wrote its
 *   call (`calls`, said by the calling code just before), so the calls the language makes for an
 *   operator, a conversion or a loop's cursor are left out; and, late, when it stands between two
 *   frames told (a callback's caller), so a stack never has a hole. What runs the person's
 *   outermost code is no hole, and stays untold. An extern only when its call was written.
 * - **The top** is the frame whose code runs now, the parent of the next call. A plain entry's code
 *   moves it in and out (`enter`, `leave`); the run moves it around an async call's resumption,
 *   which runs under whatever settled its wait, not under its caller.
 * - **A panic leaves frames without a word,** so each place that knows a frame is the innermost
 *   one running (its next statement, its return, the end of the resumption it ran in) ends those
 *   left above it as `unwound`. A hook in every entry's unwinding was rejected: only entries
 *   holding something have one.
 * - **With no stream** (a recording build run by a host that asked for no record), `enter` gives no
 *   frame, and every hook taking one does nothing.
 */

import type { Cell } from '../../objects/cell.ts';
import type { Reference } from '../../objects/reference.ts';
import type { Run } from '../../run.ts';
import type { FutureOf, RecordEvent } from './events.ts';
import type { FrameNote, Recording } from './recording.ts';
import { type Showing, shownOf } from './shown.ts';

type Told = FrameNote | undefined;

export class Recorder {
  readonly #to: Recording | undefined;
  readonly #showing: Showing;
  /** Whether the run is its instance's durable one, read back from a commit where it fails. */
  readonly #durable: boolean;
  #top: Told;
  /** The frame whose code said its next call is one its author wrote; none once that call began. */
  #announced: Told;

  /** The recorder of `run`, telling `to`, if anybody listens. */
  constructor(to: Recording | undefined, run: Pick<Run, 'instance' | 'places'>) {
    this.#to = to;
    this.#durable = run.instance.durable;
    this.#showing = {
      deref: (reference) => run.places.deref(reference),
      futureOf: (id) => to?.futures.get(id),
      frameOf: (execution) => {
        const frame = to?.calls.get(execution);
        return frame?.toldAt === undefined ? undefined : frame.id;
      },
    };
  }

  /** Whether the run tells a stream: what the run's own hooks ask before doing any work. */
  get tells(): boolean {
    return this.#to !== undefined;
  }

  // What a recording build's code calls.

  /** `frame`'s next call is one its author wrote. */
  readonly calls = (frame: Told): void => {
    this.#announced = frame;
  };

  /** A plain entry begins: its frame, a call of `called` given `inputs`. */
  readonly enter = (called: number, inputs: readonly unknown[], library: boolean): Told => {
    if (this.#to === undefined) {
      return undefined;
    }
    const frame = this.#begin(called, inputs, library);
    this.#top = frame;
    return frame;
  };

  /** A plain entry returns `value`, which this gives back. */
  readonly leave = <Given>(frame: Told, value: Given): Given => {
    if (frame !== undefined) {
      this.#returned(frame, value);
      this.#top = frame.parent;
    }
    return value;
  };

  /**
   * An async entry's code begins, running as `execution`: its frame, a call of `called` given
   * `inputs`, made by the top, which started it.
   */
  readonly start = (
    execution: { readonly object: number },
    called: number,
    inputs: readonly unknown[],
    library: boolean,
  ): Told => {
    const to = this.#to;
    if (to === undefined) {
      return undefined;
    }
    const frame = this.#begin(called, inputs, library);
    to.calls.set(execution.object, frame);
    this.#top = frame;
    return frame;
  };

  /** The frame of the async call running as `execution`, whose code asks for it as it resumes. */
  readonly frame = (execution: { readonly object: number }): Told =>
    this.#to?.calls.get(execution.object);

  /** The statement at instruction `at` of `frame`'s function begins. */
  readonly step = (frame: Told, at: number): void => {
    if (frame !== undefined) {
      this.#innermost(frame);
      this.#announced = undefined;
      this.#tell({ kind: 'statement', frame: frame.id, at });
    }
  };

  /** `frame`'s variable `variable` holds `value`. */
  readonly set = (frame: Told, variable: number, value: unknown): void => {
    if (frame !== undefined) {
      this.#tell({ kind: 'set', frame: frame.id, variable, value: this.#shown(value) });
    }
  };

  /** `frame`'s variable `variable` lives in `cell`, once it has one. */
  readonly cell = (frame: Told, variable: number, cell: Cell | undefined): void => {
    if (cell !== undefined) {
      this.set(frame, variable, cell.value);
    }
  };

  /** `frame`'s variable `variable` is what `reference` refers to, once it refers to something. */
  readonly reference = (frame: Told, variable: number, reference: Reference | undefined): void => {
    if (frame !== undefined && reference !== undefined) {
      this.set(frame, variable, this.#showing.deref(reference));
    }
  };

  // What the run calls.

  /**
   * An extern is called with `inputs`: its frame, if its call was written, the top while it runs,
   * as a function value it calls is called by it, until it leaves as a plain entry does (`leave`).
   */
  native(called: number, inputs: readonly unknown[]): Told {
    if (!this.#written()) {
      return undefined;
    }
    this.#top = this.#begin(called, inputs, true);
    return this.#top;
  }

  /**
   * The call running as `execution` runs on from here; what ran before it, for `settled`. One
   * starting has no frame yet: the top stays its starter until its code begins (`start`).
   */
  resumed(execution: number): Told {
    const outer = this.#top;
    this.#top = this.#to?.calls.get(execution) ?? outer;
    return outer;
  }

  /**
   * The resumption of `execution` is over, `outer` running again: it parked, or `ended` with
   * `value`, or with none where it was stopped or left by a panic.
   */
  settled(
    execution: number,
    outer: Told,
    ended: boolean,
    value: { readonly returned: unknown } | undefined,
  ): void {
    const frame = this.#to?.calls.get(execution);
    if (frame !== undefined && value !== undefined) {
      this.#returned(frame, value.returned);
    }
    // Whatever it called and never returned from is gone, and so is it unless it parked. One with
    // no frame (the language's own) ran what it called under `outer`.
    this.#unwind(this.#top, frame ?? outer);
    if (frame !== undefined && ended) {
      this.#unwound(frame);
      this.#to?.callEnded(execution, this.#durable);
    }
    this.#top = outer;
  }

  /** The frame running now, which code run outside every call's code goes back to (`backTo`). */
  top(): Told {
    return this.#top;
  }

  /** Code the run ran under `outer` is over: what it never returned from is gone. */
  backTo(outer: Told): void {
    this.#unwind(this.#top, outer);
    this.#top = outer;
  }

  /** The future with id `future` is `of` something the run knows. */
  noted(future: number, of: FutureOf): void {
    this.#to?.futures.set(future, of);
  }

  /** The instance committed. */
  saved(): void {
    this.#to?.saved();
  }

  /** This run was read back from the instance's last commit. */
  readBack(): void {
    this.#to?.readBack();
  }

  // Frames.

  #tell(event: RecordEvent): number {
    return (this.#to as Recording).tell(event);
  }

  #shown(value: unknown) {
    return shownOf(value, this.#showing);
  }

  /** Whether the call beginning now is one the top's author wrote. */
  #written(): boolean {
    return this.#announced !== undefined && this.#announced === this.#top;
  }

  /**
   * A frame of `called` under the top, given `inputs`: told as it begins if the person's or of a
   * written call, whose announcement it takes.
   */
  #begin(called: number, inputs: readonly unknown[], library: boolean): FrameNote {
    const frame = (this.#to as Recording).frame(called, this.#top, library);
    if (!library || this.#written()) {
      this.#told(frame, inputs);
    }
    this.#announced = undefined;
    return frame;
  }

  /** Tells `frame`'s call, given `inputs`, as made by the nearest frame told that called it. */
  #told(frame: FrameNote, inputs: readonly unknown[]): void {
    this.#toldUnder(frame, this.#caller(frame), inputs);
  }

  /**
   * The nearest frame told among `frame`'s callers, every running one between told late first,
   * outermost first; none where none is told, which leaves `frame` the outermost one told.
   */
  #caller(frame: FrameNote): Told {
    const between: FrameNote[] = [];
    let nearest = frame.parent;
    for (; nearest !== undefined && nearest.toldAt === undefined; nearest = nearest.parent) {
      if (!nearest.ended) {
        between.push(nearest);
      }
    }
    if (nearest === undefined) {
      return undefined;
    }
    for (const late of between.reverse()) {
      this.#toldUnder(late, nearest);
      nearest = late;
    }
    return nearest;
  }

  #toldUnder(frame: FrameNote, caller: Told, inputs?: readonly unknown[]): void {
    frame.toldAt = this.#tell({
      kind: 'call',
      frame: frame.id,
      function: frame.function,
      ...(caller === undefined ? {} : { parent: caller.id }),
      ...(inputs === undefined ? {} : { inputs: inputs.map((each) => this.#shown(each)) }),
      library: frame.library,
    });
  }

  /** `frame` returned `value`, whatever it called and never returned from gone. */
  #returned(frame: FrameNote, value: unknown): void {
    this.#innermost(frame);
    frame.ended = true;
    if (frame.toldAt !== undefined) {
      this.#tell({ kind: 'return', frame: frame.id, value: this.#shown(value) });
    }
  }

  /** `frame`'s code runs, so it is the top: what stands above it was left by a panic. */
  #innermost(frame: FrameNote): void {
    if (this.#top !== frame) {
      this.#unwind(this.#top, frame);
      this.#top = frame;
    }
  }

  /** Ends every frame from `from` up to `until`, itself left alone, as left with no return. */
  #unwind(from: Told, until: Told): void {
    for (let each = from; each !== undefined && each !== until; each = each.parent) {
      this.#unwound(each);
    }
  }

  #unwound(frame: FrameNote): void {
    if (frame.ended) {
      return;
    }
    frame.ended = true;
    if (frame.toldAt !== undefined) {
      this.#tell({ kind: 'unwound', frame: frame.id });
    }
  }
}
