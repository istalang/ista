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
 * - **A job's code is told the job's stream** (observer/runs.ts `JobRan`): the call that began a
 *   delegated job (`serves`) is the run's own, and what it calls from then on is the job's, down
 *   every call. A frame is told into its own stream, under no caller of another: a job's stack ends
 *   at the code it was delegated, the loop serving it being no part of it.
 * - **The loop serving jobs is told in no stream** (`FrameNote.serving`): the program's job server
 *   (the Definition names it) and what it calls of the std, down to the code a job was delegated,
 *   which is the first of the job's stream. It begins under the program's call that opened its
 *   runtime, so the rule of callers told would tell its every turn in the stream of a start that
 *   only awaits.
 * - **A run nobody listens to has none** (`Run.recorder`), which its callers and the code a recording
 *   build emits ask by `?.`: nothing here checks for a listener. A hook given no frame does nothing:
 *   an extern's whose call was not written, or a call's whose beginning another stream was told.
 */

import type { RunTables } from '../../../../definition/run/run-tables.ts';
import type { Shown } from '../../../observer/record.ts';
import type { JobRan } from '../../../observer/runs.ts';
import type { WaitCause } from '../../../observer/waits.ts';
import { jobServerOf } from '../../capabilities.ts';
import { causeOf } from '../../executions/waits.ts';
import type { Cell } from '../../objects/cell.ts';
import type { Execution, Frame } from '../../objects/execution.ts';
import { Future } from '../../objects/future.ts';
import type { Reference } from '../../objects/reference.ts';
import type { Run } from '../../run.ts';
import { isWritten } from '../traces/written-code.ts';
import { hook } from './hook.ts';
import {
  type FrameNote,
  isUnderTold,
  type Recording,
  unheard,
  unwind,
  unwound,
  writtenOver,
} from './recording.ts';
import { resultLimits, type Showing, shownOf } from './shown.ts';

type Told = FrameNote | undefined;

/** The stream a job's frames are told in; none where it is not recorded. */
type StreamOfJob = (job: JobRan) => Recording | undefined;

export class Recorder {
  readonly #to: Recording;
  readonly #showing: Showing;
  /** The stream of each job the run serves; none where nobody listens to it. */
  readonly #streamOf: StreamOfJob;
  /** The stream a value is being shown in: a future's frame is one of that stream alone. */
  #shownIn: Recording;
  /** What a call's future is of: a future it was given (`start`) or came to await (`awaits`). */
  readonly #derived = new WeakMap<Future, WaitCause>();
  readonly #awaitersOf: (execution: Execution) => readonly Frame[];
  /** What says which functions make futures of their own (`FrameNote.makes`). */
  readonly #tables: Pick<RunTables, 'functions'>;
  /** The function serving the program's jobs (`FrameNote.serving`); none in one that delegates nothing. */
  readonly #jobServer: number | undefined;
  #top: Told;
  /** The frame whose code said its next call is one its author wrote; none once that call began. */
  #announced: Told;
  /** The instruction of that frame's function that wrote the call: a field beside it, so a call allocates nothing to say it. */
  #announcedAt = 0;

  /** The recorder of `run`, telling the stream `to`, and `streamOf` each job it serves, if any. */
  constructor(to: Recording, run: Run, streamOf: StreamOfJob = () => undefined) {
    this.#to = to;
    this.#shownIn = to;
    this.#streamOf = streamOf;
    this.#tables = run.tables;
    this.#jobServer = jobServerOf(run.tables)?.serve;
    this.#showing = {
      types: run.tables.types,
      deref: (reference) => run.places.deref(reference),
      matterOf: (future) => causeOf(run, future) ?? jobOf(future) ?? this.#derived.get(future),
      frameOf: (execution) => {
        const frame = this.#to.frameOf(execution);
        return frame?.toldAt === undefined || frame.stream !== this.#shownIn ? undefined : frame.id;
      },
    };
    this.#awaitersOf = (execution) => run.executions.awaitersOf(execution);
  }

  /**
   * How many events the stream of the code running now was told, the run's own or a job's, as a
   * log written now says where it stands.
   */
  get told(): number {
    return this.#running().told;
  }

  /** The stream the code running now is told into: what the top calls. */
  #running(): Recording {
    return this.#top?.serves ?? this.#top?.stream ?? this.#to;
  }

  /** The call running as `execution` began `job`: what it calls from here on is the job's. */
  serves(execution: number, job: JobRan): void {
    const frame = this.#to.frameOf(execution);
    if (frame !== undefined) {
      frame.serves = this.#streamOf(job) ?? unheard();
    }
  }

  /**
   * The frame, as its stream was told it, of the async call running as `execution`; none untold.
   * A job's call's is one of the job's stream.
   */
  toldFrame(execution: number): number | undefined {
    const frame = this.#to.frameOf(execution);
    return frame?.toldAt === undefined ? undefined : frame.id;
  }

  // What a recording build's code calls.

  /** `frame`'s next call is one its author wrote, at instruction `at` of its function. */
  readonly calls = (frame: Told, at: number): void => {
    this.#announced = frame?.toldAt === undefined ? undefined : frame;
    this.#announcedAt = at;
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
      frame.stream.tell({ kind: 'statement', frame: frame.id, at });
    }
  });

  /** `frame`'s variable `variable` holds `value`. */
  readonly set = hook((frame: Told, variable: number, value: unknown): void => {
    if (frame?.toldAt !== undefined) {
      frame.stream.tell({
        kind: 'set',
        frame: frame.id,
        variable,
        value: this.#shown(value, frame.stream),
      });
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
    unwind(this.#top, frame ?? outer);
    if (frame !== undefined && ended) {
      unwound(frame);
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
    unwind(this.#top, outer);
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
      within.stream.tell({ kind: 'of', frame: within.id, of });
    }
  }

  /** Code running now delegated job `job`: so is the future of the call its author wrote. */
  delegated(job: number): void {
    const written = writtenOver(this.#top);
    written?.stream.tell({ kind: 'of', frame: written.id, of: { kind: 'job', job } });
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
        frame.stream.tell({ kind: 'of', frame: frame.id, of });
      }
    }
  }

  /** `value` as the run's own stream shows one. */
  shown(value: unknown): Shown {
    return this.#shown(value, this.#to);
  }

  /** `value`, what a start gave, as its stream shows one but at a result's own size. */
  shownResult(value: unknown): Shown {
    this.#shownIn = this.#to;
    return shownOf(value, this.#showing, resultLimits);
  }

  /** `value` as `stream` shows one. */
  #shown(value: unknown, stream: Recording): Shown {
    this.#shownIn = stream;
    return shownOf(value, this.#showing);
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
    const top = this.#top;
    const makes = lines && isWritten(this.#tables, called);
    // Of the loop serving jobs: the job server and what it calls of the std, down to a job's code.
    const serving = called === this.#jobServer || (top?.serving === true && !makes);
    const frame = this.#running().frame(called, top, { makes, serving });
    if (!serving && (frame.makes || this.#written() || (lines && isUnderTold(frame)))) {
      this.#told(frame, inputs, this.#written() ? this.#announcedAt : undefined);
    }
    this.#announced = undefined;
    return frame;
  }

  /**
   * Tells `frame`'s call, given `inputs`, as made by the nearest frame told that called it: at its
   * instruction `at`, where its code wrote the call.
   */
  #told(frame: FrameNote, inputs: readonly unknown[], at?: number): void {
    this.#toldUnder(frame, this.#caller(frame), inputs, at);
  }

  /**
   * The nearest frame told and still running among `frame`'s callers, every running one between
   * told late first, outermost first; none where none is, which leaves `frame` the outermost one
   * told. One that ended is no caller to hang under: an async call runs on after whoever began it
   * (the serving of a runtime the program opened, begun by an `open` long returned), and whoever
   * keeps the record hangs a frame whose caller ends under the next one alike
   * (playground/record/calls-held.ts), so a stack is whole down to what was started. One of
   * another stream is no caller either (the banner).
   */
  #caller(frame: FrameNote): Told {
    const between: FrameNote[] = [];
    let nearest = frame.parent;
    const isNone = (caller: FrameNote) => caller.toldAt === undefined || caller.ended;
    for (
      ;
      nearest !== undefined && nearest.stream === frame.stream && isNone(nearest);
      nearest = nearest.parent
    ) {
      // One of the loop serving jobs is told in no stream, late as little as at its call.
      if (!(nearest.ended || nearest.serving)) {
        between.push(nearest);
      }
    }
    if (nearest === undefined || nearest.stream !== frame.stream) {
      return undefined;
    }
    for (const late of between.reverse()) {
      this.#toldUnder(late, nearest);
      nearest = late;
    }
    return nearest;
  }

  /** Tells `frame`'s call under `caller`, written at its instruction `at` where that is said. */
  #toldUnder(frame: FrameNote, caller: Told, inputs?: readonly unknown[], at?: number): void {
    frame.toldAt = frame.stream.tell({
      kind: 'call',
      frame: frame.id,
      function: frame.function,
      ...(caller === undefined ? {} : { parent: caller.id }),
      ...(at === undefined || caller === undefined ? {} : { at }),
      ...(inputs === undefined
        ? {}
        : { inputs: inputs.map((each) => this.#shown(each, frame.stream)) }),
    });
  }

  /** `frame` returned `value`, whatever it called and never returned from gone. */
  #returned(frame: FrameNote, value: unknown): void {
    this.#innermost(frame);
    frame.ended = true;
    if (frame.toldAt !== undefined) {
      frame.stream.tell({
        kind: 'return',
        frame: frame.id,
        value: this.#shown(value, frame.stream),
      });
    }
  }

  /** `frame`'s code runs, so it is the top: what stands above it was left by a panic. */
  #innermost(frame: FrameNote): void {
    if (this.#top !== frame) {
      unwind(this.#top, frame);
      this.#top = frame;
    }
  }
}

/** The job the call giving `future` delegated and awaits the result of: what the future is of. */
function jobOf(future: Future): WaitCause | undefined {
  const job = future.execution?.awaitsJob;
  return job === undefined ? undefined : { kind: 'job', job };
}
