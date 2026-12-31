/**
 * What one run tells of itself into its stream (recording.ts), called by a recording build's code
 * (codegen/instructions/recording.ts, as `rec`) and by the run where a call begins or ends outside
 * that code: an async call's resumption and end (executions/executions.ts), an extern's call
 * (externs.ts).
 *
 * - **Which frames are told.** One told statement by statement (`lines`, said by its code), whatever
 *   file it is of, wherever code told led to it. Any other, an extern or an entry lowering built,
 *   when its call was written (`calls`, said by the calling code just before), so the calls the
 *   language makes of natives for an operator, a conversion or a loop's cursor are left out; and,
 *   late, when it stands between two frames told, so a stack never has a hole.
 * - **What nobody in the program called is untold:** the std's own code running the program (its
 *   scheduling, what serves a context) has no caller told, and stays out until it calls the
 *   program's. A function of the program's own packages (`FrameNote.makes`) is told always: it is
 *   what was started.
 * - **The top** is the frame whose code runs now, the parent of the next call. A plain entry's code
 *   moves it in and out (`enter`, `leave`); the run moves it around an async call's resumption,
 *   which runs under whatever settled its wait, not under its caller.
 * - **A panic leaves frames without a word,** so each place that knows a frame is the innermost
 *   one running (its next statement, its return, the end of the resumption it ran in) ends those
 *   left above it as `unwound`. A hook in every entry's unwinding was rejected: only entries
 *   holding something have one.
 * - **The stack may run out in a hook,** or in whoever listens: said again from the hook's call
 *   (`hook`), or the recursion panic would be traced to nothing, a trace reading the program's
 *   frames off the innermost few of the stack.
 * - **A run nobody listens to has none** (`Run.recorder`), which its callers and the code a recording
 *   build emits ask by `?.`: nothing here checks for a listener. A hook given no frame does nothing:
 *   an extern's whose call was not written, or a call's whose beginning another stream was told.
 */

import type { RunTables } from '../../../../definition/run/run-tables.ts';
import { exhaustedHere } from '../../../natives/panic.ts';
import type { RecordEvent, Shown } from '../../../observer/record.ts';
import type { WaitCause } from '../../../observer/waits.ts';
import { causeOf } from '../../executions/waits.ts';
import type { Cell } from '../../objects/cell.ts';
import type { Execution, Frame } from '../../objects/execution.ts';
import { Future } from '../../objects/future.ts';
import type { Reference } from '../../objects/reference.ts';
import type { Run } from '../../run.ts';
import { isWritten } from '../traces/code-owners.ts';
import type { FrameNote, Recording } from './recording.ts';
import { resultLimits, type Showing, shownOf } from './shown.ts';

type Told = FrameNote | undefined;

/**
 * `tell`, as code of the program calls it: the host's stack running out beneath it, in telling or
 * in whoever listens, is said from its call, where a trace finds the program's frames.
 */
function hook<Given extends unknown[], Answer>(tell: (...given: Given) => Answer) {
  return (...given: Given): Answer => {
    try {
      return tell(...given);
    } catch (error) {
      throw exhaustedHere(error);
    }
  };
}

export class Recorder {
  readonly #to: Recording;
  readonly #showing: Showing;
  /** What a call's future is of: a future it was given (`start`) or came to await (`awaits`). */
  readonly #derived = new WeakMap<Future, WaitCause>();
  readonly #awaitersOf: (execution: Execution) => readonly Frame[];
  /** What says which functions make futures of their own (`FrameNote.makes`). */
  readonly #tables: Pick<RunTables, 'functions' | 'modules'>;
  #top: Told;
  /** The frame whose code said its next call is one its author wrote; none once that call began. */
  #announced: Told;

  /** The recorder of `run`, telling the stream `to`. */
  constructor(to: Recording, run: Run) {
    this.#to = to;
    this.#tables = run.tables;
    this.#showing = {
      types: run.tables.types,
      deref: (reference) => run.places.deref(reference),
      matterOf: (future) => causeOf(run, future) ?? jobOf(future) ?? this.#derived.get(future),
      frameOf: (execution) => this.toldFrame(execution),
    };
    this.#awaitersOf = (execution) => run.executions.awaitersOf(execution);
  }

  /** How many events its stream was told, as a log written now says where it stands. */
  get told(): number {
    return this.#to.told;
  }

  /** The frame, as the stream was told it, of the async call running as `execution`; none untold. */
  toldFrame(execution: number): number | undefined {
    const frame = this.#to.frameOf(execution);
    return frame?.toldAt === undefined ? undefined : frame.id;
  }

  // What a recording build's code calls.

  /** `frame`'s next call is one its author wrote. */
  readonly calls = (frame: Told): void => {
    this.#announced = frame?.toldAt === undefined ? undefined : frame;
  };

  /** A plain entry begins: its frame, a call of `called` given `inputs`. */
  readonly enter = hook((called: number, inputs: readonly unknown[], lines: boolean): FrameNote => {
    const frame = this.#begin(called, inputs, lines);
    this.#top = frame;
    return frame;
  });

  /** A plain entry returns `value`, which this gives back. */
  readonly leave = hook(<Given>(frame: Told, value: Given): Given => {
    if (frame !== undefined) {
      this.#returned(frame, value);
      this.#top = frame.parent;
    }
    return value;
  });

  /**
   * An async entry's code begins, running as `execution`: its frame, a call of `called` given
   * `inputs`, made by the top, which started it.
   */
  readonly start = hook(
    (
      execution: { readonly object: number; readonly future: Future },
      called: number,
      inputs: readonly unknown[],
      lines: boolean,
    ): FrameNote => {
      const frame = this.#begin(called, inputs, lines);
      this.#to.began(execution.object, frame);
      // A call that makes none of its own (`makes`), given a future the run knows the matter of,
      // gives one of the same matter: the std's wrapping of what a native made.
      const of = frame.makes ? undefined : inputs.map((each) => this.#matterOf(each)).find(Boolean);
      if (of !== undefined) {
        this.#derived.set(execution.future, of);
      }
      this.#top = frame;
      return frame;
    },
  );

  /** The frame of the async call running as `execution`, whose code asks for it as it resumes. */
  readonly frame = (execution: { readonly object: number }): Told =>
    this.#to.frameOf(execution.object);

  /** The statement at instruction `at` of `frame`'s function begins. */
  readonly step = hook((frame: Told, at: number): void => {
    if (frame === undefined) {
      return;
    }
    this.#innermost(frame);
    this.#announced = undefined;
    if (frame.toldAt !== undefined) {
      this.#tell({ kind: 'statement', frame: frame.id, at });
    }
  });

  /** `frame`'s variable `variable` holds `value`. */
  readonly set = hook((frame: Told, variable: number, value: unknown): void => {
    if (frame?.toldAt !== undefined) {
      this.#tell({ kind: 'set', frame: frame.id, variable, value: this.shown(value) });
    }
  });

  /** `frame`'s variable `variable` lives in `cell`, once it has one. */
  readonly cell = hook((frame: Told, variable: number, cell: Cell | undefined): void => {
    if (cell !== undefined) {
      this.set(frame, variable, cell.value);
    }
  });

  /** `frame`'s variable `variable` is what `reference` refers to, once it refers to something. */
  readonly reference = hook(
    (frame: Told, variable: number, reference: Reference | undefined): void => {
      if (frame !== undefined && reference !== undefined) {
        this.set(frame, variable, this.#showing.deref(reference));
      }
    },
  );

  // What the run calls.

  /**
   * An extern is called with `inputs`: its frame, if its call was written, the top while it runs,
   * as a function value it calls is called by it, until it leaves as a plain entry does (`leave`).
   */
  readonly native = hook((called: number, inputs: readonly unknown[]): Told => {
    if (!this.#written()) {
      return undefined;
    }
    this.#top = this.#begin(called, inputs, false);
    return this.#top;
  });

  /**
   * The call running as `execution` runs on from here; what ran before it, for `settled`. One
   * starting has no frame yet: the top stays its starter until its code begins (`start`).
   */
  resumed(execution: number): Told {
    const outer = this.#top;
    this.#top = this.#to.frameOf(execution) ?? outer;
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
    const frame = this.#to.frameOf(execution);
    if (frame !== undefined && value !== undefined) {
      this.#returned(frame, value.returned);
    }
    // Whatever it called and never returned from is gone, and so is it unless it parked. One with
    // no frame (the language's own) ran what it called under `outer`.
    this.#unwind(this.#top, frame ?? outer);
    if (frame !== undefined && ended) {
      this.#unwound(frame);
      this.#to.ended(execution);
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

  /**
   * A native made `future`: where the run knows what it is of, so is the
   * plain call whose code made it and gives it on (the std's `time.delay`), the nearest one told,
   * if it makes none of its own (`makes`): a line that does is where its future was made. Never looked for past an
   * async call, which is begun under whoever started it and may run on for another (a loop serving
   * several callers): its future is of what it comes to await (`awaits`).
   */
  made(future: Future): void {
    const of = this.#matterOf(future);
    let within = this.#top;
    while (
      within?.makes === false &&
      !within.isAsync &&
      (within.toldAt === undefined || within.ended)
    ) {
      within = within.parent;
    }
    if (of !== undefined && within?.makes === false && !within.isAsync) {
      this.#tell({ kind: 'of', frame: within.id, of });
    }
  }

  /**
   * The call `execution` came to await `awaited`: where the run knows what that is of, so is the
   * call's own future, and that of each call awaiting it in turn, up to the first that
   * makes its own (`makes`), since a line of it is where its future was made. Read off who awaits whom, never off
   * whose code began a call: a loop serving several callers is begun under the first of them, and
   * what it makes for another is none of the first one's.
   */
  awaits(execution: Execution, awaited: unknown): void {
    const of = this.#matterOf(awaited);
    if (of === undefined) {
      return;
    }
    const awaiters = this.#awaitersOf(execution).map((frame) => frame.execution);
    for (const each of [execution, ...awaiters]) {
      const frame = this.#to.frameOf(each.object);
      if (frame?.makes === true) {
        return;
      }
      this.#derived.set(each.future, of);
      if (frame?.toldAt !== undefined && !frame.ended) {
        this.#tell({ kind: 'of', frame: frame.id, of });
      }
    }
  }

  /** `value` as the stream shows one. */
  shown(value: unknown): Shown {
    return shownOf(value, this.#showing);
  }

  /** `value`, what a start gave, as the stream shows one but at a result's own size. */
  shownResult(value: unknown): Shown {
    return shownOf(value, this.#showing, resultLimits);
  }

  /** The instance committed. */
  saved(): void {
    this.#to.saved();
  }

  /** This run was read back from the instance's last commit. */
  readBack(): void {
    this.#to.readBack();
  }

  // Frames.

  #tell(event: RecordEvent): number {
    return this.#to.tell(event);
  }

  /** What `value` is of, where it is a future the run knows the matter of. */
  #matterOf(value: unknown): WaitCause | undefined {
    return value instanceof Future ? this.#showing.matterOf(value) : undefined;
  }

  /** Whether the call beginning now is one the top's author wrote. */
  #written(): boolean {
    return this.#announced !== undefined && this.#announced === this.#top;
  }

  /**
   * A frame of `called` under the top, given `inputs`: told as it begins as the banner says, a
   * written call's announcement taken.
   */
  #begin(called: number, inputs: readonly unknown[], lines: boolean): FrameNote {
    const frame = this.#to.frame(called, this.#top, lines && isWritten(this.#tables, called));
    if (frame.makes || this.#written() || (lines && isUnderTold(frame))) {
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
   * The nearest frame told and still running among `frame`'s callers, every running one between
   * told late first, outermost first; none where none is, which leaves `frame` the outermost one
   * told. One that ended is no caller to hang under: an async call runs on after whoever began it
   * (the serving of a runtime the program opened, begun by an `open` long returned), and whoever
   * keeps the record hangs a frame whose caller ends under the next one alike
   * (playground/record/calls-held.ts), so a stack is whole down to what was started.
   */
  #caller(frame: FrameNote): Told {
    const between: FrameNote[] = [];
    let nearest = frame.parent;
    const isNone = (caller: FrameNote) => caller.toldAt === undefined || caller.ended;
    for (; nearest !== undefined && isNone(nearest); nearest = nearest.parent) {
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
      ...(inputs === undefined ? {} : { inputs: inputs.map((each) => this.shown(each)) }),
    });
  }

  /** `frame` returned `value`, whatever it called and never returned from gone. */
  #returned(frame: FrameNote, value: unknown): void {
    this.#innermost(frame);
    frame.ended = true;
    if (frame.toldAt !== undefined) {
      this.#tell({ kind: 'return', frame: frame.id, value: this.shown(value) });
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

/** Whether some caller of `frame` was told and runs. */
function isUnderTold({ parent }: FrameNote): boolean {
  let caller = parent;
  while (caller !== undefined && (caller.toldAt === undefined || caller.ended)) {
    caller = caller.parent;
  }
  return caller !== undefined;
}

/** The job the call giving `future` delegated and awaits the result of: what the future is of. */
function jobOf(future: Future): WaitCause | undefined {
  const job = future.execution?.awaitsJob;
  return job === undefined ? undefined : { kind: 'job', job };
}
