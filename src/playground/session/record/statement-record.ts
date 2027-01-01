/**
 * The statement record of one run, as its session keeps it (docs/arch/playground.md, The record):
 * a stream per start, per context and per attempt of a job (record/stream-steps.ts), told to the pages by the steps each
 * holds, and read by them a stretch or a stack at a time.
 *
 * - **Kept with the run** (run/run-kept.ts): it outlives the run's end and its runner, until the
 *   next clean start, so it is read with what the build kept of its names (build/record-names.ts),
 *   never by asking the runner.
 * - **Read as a page shows it:** a function and a variable by name, a statement by its line, a
 *   value by shown-values.ts. A future says what it is of as the session knows it when read: an
 *   external call by its number, which the calls know by the future it fills (run/calls.ts).
 * - **What a context or a job runs is said by its record and its build**, one rule for both. A
 *   context runs a block, the first call of the person's code in its stream, and so does a job,
 *   its `delegate`'s. Where the build says that block
 *   is one call of a function (build/record-names.ts `soleCalls`: the short form
 *   `runtime.once("id") work(order)`, or the same in braces), the context runs that function,
 *   with the inputs that call gave it; any other first call is named as itself, with its
 *   own inputs: a longer block, which has none, or a function a start of the page's
 *   called straight into the context. Rejected: naming
 *   it by the first call the block happens to make, which is a helper's in a longer block.
 * - **A wait's stack is its frame's, as it stands:** the runtime names the frame in the wait
 *   (`Wait.frame`), and the stream reads the calls running now from it, which it keeps whatever
 *   it dropped. Rejected: the wait saying a step, a number of the window's that leaves it while
 *   the wait stands.
 * - **The stack at a moment is kept with the stream** (`momentAt`), as it stood: a page looks
 *   back at any moment, while its step leaves the stream by what ran after it, a library's work
 *   under `main` most of all. That stack is read to say the moment's line, so keeping it costs a
 *   moment no more than it did. The last of them are kept, as many as the window of the person's
 *   steps holds: a context waking on a timer for hours makes moments without end, and an older
 *   one reads as a step dropped. Rejected: the stream holding such a step for good, which only
 *   the session's stream would know of, and the runner tells a stream whole (`stands`) from its
 *   own.
 * - **What a call began or returned is the commit's to tell** (runtime `Commit.calls`), never
 *   read off the stream, which drops steps: this only names the function and reads the value
 *   (`functionCalled`, `shown`), as it does a step's.
 */

import { isBlock } from '../../../definition/keys/spelled-names.ts';
import { isOfLibrary, isOfStd } from '../../../foundation/language/names/code-owner.ts';
import { compareOrdered } from '../../../foundation/language/values/order.ts';
import { LastKept } from '../../../foundation/structures/collections/last-kept.ts';
import { memo } from '../../../foundation/structures/memo/index.ts';
import type { RecordEvent, Shown } from '../../../runtime/observer/record.ts';
import type { Site } from '../../../runtime/observer/sites.ts';
import type { WaitCause } from '../../../runtime/observer/waits.ts';
import type { RecordNames } from '../../build/record-names.ts';
import type { FrameOf } from '../../history/steps/calls-told.ts';
import type { StepOutline } from '../../history/steps/stands.ts';
import { framesWaitedFor } from '../../history/steps/stepping.ts';
import type { Awaited } from '../../protocol/awaited.ts';
import type { EventOf } from '../../protocol/page-events.ts';
import { type RanBy, streamOf } from '../../protocol/ran-by.ts';
import type {
  RecordedValue,
  StepsAnswer,
  VariablesAnswer,
} from '../../protocol/record/record-protocol.ts';
import type { PathsShown } from '../../protocol/seen/paths-shown.ts';
import type { TimeTold } from '../../protocol/values/time-told.ts';
import type { FrameHeld } from '../../record/calls-held.ts';
import { type StepsKept, type StreamState, StreamSteps } from '../../record/stream-steps.ts';
import { begunKey, futuresIn } from './futures-held.ts';
import { fieldsLogged } from './log-fields.ts';
import { frameSite, functionName, functionNamed, lineModule } from './named.ts';
import { frameRead, outlined, stepRead } from './shown-steps.ts';
import { type Reading, readValue } from './shown-values.ts';

export interface RecordSeams {
  readonly emit: (event: EventOf<'record'>) => void;
  /** The names of the build the run is of; none before a build, when nothing records. */
  readonly names: RecordNames | undefined;
  /** How many steps of each stream are kept. */
  readonly size: StepsKept;
  /** What a future the runs of `of` hold is of by `cause`, said as what is awaited is. */
  readonly awaited: (of: RanBy, cause: TimeTold<WaitCause>) => Awaited;
  /** The context or the job `of` runs `function_`, given `inputs`; none of a block, or of a call told late. */
  readonly runs: (
    of: RanBy,
    function_: string,
    inputs: readonly RecordedValue[] | undefined,
  ) => void;
}

/** What stands for a stream not heard of: it has no step. */
const notHeld = {};

interface Kept {
  readonly of: RanBy;
  readonly stream: StreamSteps;
  /** By step: the stack at each a moment stands on, as it stood then (the banner). */
  readonly stood: LastKept<number, readonly FrameHeld[]>;
  /** Whether what its context or job runs was said, and the block's frame while its one call is to come. */
  named: 'no' | 'yes' | { readonly block: number; readonly calls: number };
  /** The function each frame running is a call of, as heard. */
  calls: Map<number, number>;
  /** The modules a line of was begun in since they were last taken (`linesBegun`). */
  readonly begun: Set<string>;
}

/** Where a stream stands: its last step, and the line of the person's code it is at. */
export interface StoodAt {
  readonly step: number | undefined;
  readonly site: Site | undefined;
}

/**
 * The line a stream standing on `stack` is shown at: of the nearest frame of the program's own
 * packages that has begun one, as a wait and a log say theirs (runtime/observer/sites.ts).
 */
function siteShown(stack: readonly FrameHeld[], names: RecordNames): Site | undefined {
  return stack
    .flatMap(({ function: called, at, wrote }) =>
      at === undefined ? [] : [frameSite(names, called, { at, wrote })],
    )
    .find((site) => site !== undefined && !isOfStd(site.module));
}

export class StatementRecord {
  readonly #seams: RecordSeams;
  readonly #streams = new Map<string, Kept>();
  /** By how a stream stands (`StreamSteps.standing`), its outline. */
  readonly #outlines = new WeakMap<object, readonly StepOutline[]>();
  readonly #futures = new WeakMap<object, Map<string, readonly Awaited[]>>();
  readonly #heldFirst = new WeakMap<Kept, { upTo: number; readonly at: Map<string, number> }>();

  constructor(seams: RecordSeams) {
    this.#seams = seams;
  }

  /** Keeps `events`, the next of `of`'s stream, and tells the steps it holds now. */
  heard(of: RanBy, events: readonly RecordEvent[]): void {
    const kept = this.#kept(of);
    for (const event of events) {
      kept.stream.heard(event);
      this.#names(kept, event);
      this.#begins(kept, event);
    }
    this.#told(kept);
  }

  /** `of`'s stream stands as `state` says, its runs having told more than is kept meanwhile. */
  stands(of: RanBy, state: StreamState): void {
    const kept = this.#kept(of);
    // Told whole, not event by event: the lines begun since are read off the steps it holds of
    // them, those it dropped meanwhile unknown.
    const { last } = kept.stream.span;
    kept.stream.stands(state);
    kept.calls = new Map();
    for (const { event, function: called } of kept.stream.read(last + 1, kept.stream.span.last)) {
      if (event.kind === 'statement' && called !== undefined) {
        this.#begun(kept, called);
      }
    }
    for (const { frame, function: called } of kept.stream.running()) {
      kept.calls.set(frame, called);
    }
    this.#told(kept);
  }

  /**
   * The modules a line of was begun in by the stream of `of` since this was last asked, which
   * forgets them: asked as a moment of it happens, they are that moment's, kept with it whatever
   * steps the stream drops later.
   */
  linesBegun(of: RanBy): readonly string[] {
    const kept = this.#streams.get(streamOf(of));
    const modules = [...(kept?.begun ?? [])].sort(compareOrdered);
    kept?.begun.clear();
    return modules;
  }

  /**
   * Keeps whose line `event` begins, of `kept`'s stream. Not the one call of the block its
   * context or job begins with (`Kept.named`): that is written on the line that started it, and
   * is no line of what the context or job runs. Any other function of one call is a line of its
   * own, a block a library is given among them. Rejected: leaving out every function the build
   * says is one call, which took such a block's line for nobody's.
   */
  #begins(kept: Kept, event: RecordEvent): void {
    if (event.kind === 'call') {
      kept.calls.set(event.frame, event.function);
    } else if (event.kind === 'return' || event.kind === 'unwound') {
      kept.calls.delete(event.frame);
    } else if (event.kind === 'statement') {
      const called = kept.calls.get(event.frame);
      const isItsBlock = typeof kept.named === 'object' && kept.named.block === event.frame;
      if (called !== undefined && !isItsBlock) {
        this.#begun(kept, called);
      }
    }
  }

  /** A line of the function numbered `called` began in `kept`'s stream. */
  #begun(kept: Kept, called: number): void {
    const module = lineModule(this.#seams.names, called);
    if (module !== undefined) {
      kept.begun.add(module);
    }
  }

  /**
   * A moment stands where the stream of `of` stands now, in its frame `frame` where it waits in one:
   * its stack there is kept, whatever steps the stream drops. What ran last is not always where it
   * waits: the std's code of a caller's own await runs after. Nothing of a stream not heard of.
   */
  momentAt(of: RanBy, frame?: number): StoodAt {
    const kept = this.#streams.get(streamOf(of));
    const last = this.stepNow(of);
    const { names } = this.#seams;
    if (kept === undefined || last === undefined) {
      return { step: undefined, site: undefined };
    }
    const stack = kept.stream.stackAt(last, frame);
    if (stack !== undefined) {
      kept.stood.keep(last, stack);
    }
    return { step: last, site: names && siteShown(stack ?? [], names) };
  }

  /** The last step of `of`'s stream as it stands now; none where it holds none. */
  stepNow(of: RanBy): number | undefined {
    const { last = -1 } = this.#streams.get(streamOf(of))?.stream.span ?? {};
    return last < 0 ? undefined : last;
  }

  /**
   * The last step of `of`'s stream as it stood when it had been told `events` events; none where
   * the record holds none of then.
   */
  stepToldBy(of: RanBy, events: number): number | undefined {
    return this.#streams.get(streamOf(of))?.stream.stepToldBy(events);
  }

  /**
   * The fields the line logged at the step `step` of `of`'s stream was given, as the record holds
   * them (log-fields.ts); none where it holds none of them.
   */
  fieldsLogged(of: RanBy, step: number): RecordedValue | undefined {
    const kept = this.#streams.get(streamOf(of));
    const reading = kept && this.#reading(kept);
    const stack = kept?.stream.stackAt(step);
    return reading && stack && fieldsLogged(stack, reading);
  }

  /** `value`, a value the runs of `of` showed, as a page reads it; none with no build's names. */
  shown(of: RanBy, value: Shown | undefined): RecordedValue | undefined {
    const reading = value === undefined ? undefined : this.#reading(this.#kept(of));
    return value === undefined || reading === undefined ? undefined : readValue(value, reading);
  }

  /**
   * The function a call of the function numbered `started` calls, by name: the one a block is the
   * one call of (the banner), else itself; its number with no build's names.
   */
  functionCalled(started: number): string {
    const { names } = this.#seams;
    return functionNamed(names, names?.soleCalls[started] ?? started);
  }

  /** `of`'s stream, begun where it is the first heard of it. */
  #kept(of: RanBy): Kept {
    const name = streamOf(of);
    const known = this.#streams.get(name);
    if (known !== undefined) {
      return known;
    }
    const { names } = this.#seams;
    const stream = new StreamSteps(this.#seams.size, (called) =>
      isOfLibrary(functionNamed(names, called)),
    );
    const kept: Kept = {
      of,
      stream,
      stood: new LastKept(this.#seams.size.authors),
      named: 'start' in of ? 'yes' : 'no',
      calls: new Map(),
      begun: new Set(),
    };
    this.#streams.set(name, kept);
    return kept;
  }

  #told({ of, stream }: Kept): void {
    this.#seams.emit({ kind: 'record', stream: streamOf(of), ...stream.span });
  }

  /** Says what `kept`'s context or job runs, once `event` tells it (the banner). */
  #names(kept: Kept, event: RecordEvent): void {
    const { named, of } = kept;
    if (named === 'yes' || event.kind !== 'call') {
      return;
    }
    const reading = this.#reading(kept);
    if (reading === undefined) {
      return;
    }
    const calls = reading.names.soleCalls[event.function];
    if (named === 'no' && calls !== undefined) {
      kept.named = { block: event.frame, calls };
      return;
    }
    const isItsCall =
      named !== 'no' && event.parent === named.block && event.function === named.calls;
    if (named !== 'no' && !isItsCall) {
      return;
    }
    kept.named = 'yes';
    // The function it runs is this call's, a block's one call or what a start called into it.
    const called = functionName(reading.names, event.function);
    // A block is called by nobody: it was given nothing to say.
    const inputs = isBlock(called) ? undefined : event.inputs;
    this.#seams.runs(
      of,
      called,
      inputs?.map((input) => readValue(input, reading)),
    );
  }

  /** What reads a value of `kept`'s stream; none with no build's names. */
  #reading({ of, stream }: Kept): Reading | undefined {
    const { names, awaited } = this.#seams;
    return (
      names && {
        names,
        causeOf: (frame) => stream.causeOf(frame),
        awaited: (cause) => awaited(of, cause),
      }
    );
  }

  /** The steps `from` to `to` of the stream `stream` that it holds; none for a stream not kept. */
  steps(stream: string, from: number, to: number): StepsAnswer | undefined {
    const kept = this.#streams.get(stream);
    const reading = kept && this.#reading(kept);
    if (kept === undefined || reading === undefined) {
      return undefined;
    }
    return {
      first: kept.stream.span.first,
      steps: kept.stream.read(from, to).map((read) => stepRead(read, reading)),
    };
  }

  /**
   * What the futures are of that the steps `from` to `to` of `stream` hold (futures-held.ts):
   * those the stream held first there before the ones handed on from earlier, each in the order
   * said. The same list while the stream stands as it does.
   */
  futuresIn(stream: string, from: number, to: number): readonly Awaited[] {
    const standing = this.#streams.get(stream)?.stream.standing ?? notHeld;
    const read = memo(this.#futures, standing, () => new Map<string, readonly Awaited[]>());
    const key = `${from}:${to}`;
    const known = read.get(key) ?? this.#firstHeldFirst(stream, from, to);
    read.set(key, known);
    return known;
  }

  #firstHeldFirst(stream: string, from: number, to: number): readonly Awaited[] {
    const held = futuresIn(this.steps(stream, from, to)?.steps ?? []);
    const first = this.#firstHeld(stream);
    const isFirst = (of: Awaited) => {
      const at = first.get(begunKey(of) ?? '');
      return at !== undefined && at >= from && at <= to;
    };
    return [...held.filter(isFirst), ...held.filter((of) => !isFirst(of))];
  }

  /**
   * The step of `stream` that first held a future of each context or job, by `begunKey`: read
   * on from where it was last read, so a stream is gone through once however long it grows, and
   * a step since dropped still counts.
   */
  #firstHeld(stream: string): ReadonlyMap<string, number> {
    const kept = this.#streams.get(stream);
    if (kept === undefined) {
      return new Map();
    }
    const known = memo(this.#heldFirst, kept, () => ({ upTo: -1, at: new Map<string, number>() }));
    const { last } = kept.stream.span;
    for (const step of this.steps(stream, known.upTo + 1, last)?.steps ?? []) {
      for (const key of futuresIn([step]).map(begunKey)) {
        if (key !== undefined && !known.at.has(key)) {
          known.at.set(key, step.step);
        }
      }
    }
    known.upTo = Math.max(known.upTo, last);
    return known.at;
  }

  /**
   * The steps held of the stream `stream`, their values left out: what a step goes by. The same
   * list while the stream stands as it does, so what is read of it is read once
   * (history/steps/calls-told.ts).
   */
  outline(stream: string): readonly StepOutline[] {
    return memo(this.#outlines, this.#streams.get(stream)?.stream.standing ?? notHeld, () =>
      this.outlineFrom(stream, 0),
    );
  }

  /** Those from the step `from` on, read anew: for a stream followed as it is told. */
  outlineFrom(stream: string, from: number): readonly StepOutline[] {
    const { names } = this.#seams;
    const { stream: kept } = this.#streams.get(stream) ?? {};
    return (kept?.read(from, kept.span.last) ?? []).map((read) => outlined(read, names));
  }

  /** By stream, the steps it holds: its last, and from which every one is kept. */
  get spans(): ReadonlyMap<string, StreamSteps['span']> {
    return new Map([...this.#streams].map(([name, { stream }]) => [name, stream.span]));
  }

  /** The frames of the stream `stream` at its step `step`, innermost first; none it doesn't hold. */
  framesAt(stream: string, step: number): readonly FrameOf[] {
    const { names } = this.#seams;
    return (this.#streams.get(stream)?.stream.stackAt(step) ?? []).map(
      ({ frame, function: called }) => ({ frame, function: functionNamed(names, called) }),
    );
  }

  /**
   * The stack of the stream `stream` at the step `at.at`, or of its running frame `at.frame` as it
   * stands now; none for a step it holds no more that no moment stands on, or a frame that runs
   * no more.
   */
  variables(
    stream: string,
    at: { readonly at: number } | { readonly frame: number },
    paths: PathsShown,
  ): VariablesAnswer | undefined {
    const kept = this.#streams.get(stream);
    const reading = kept && this.#reading(kept);
    const stack =
      'at' in at
        ? (kept?.stood.get(at.at) ?? kept?.stream.stackAt(at.at))
        : kept?.stream.stackOf(at.frame);
    if (kept === undefined || reading === undefined || stack === undefined) {
      return undefined;
    }
    const step = 'at' in at ? at.at : kept.stream.span.last;
    const shown = stack.map((frame) => frameRead(frame, reading));
    const waitedFor = framesWaitedFor(shown, this.outline(stream), paths);
    return {
      step,
      stack: shown.map((frame) => ({
        ...frame,
        ...(waitedFor.has(frame.frame) ? { isWaitedFor: true } : {}),
      })),
    };
  }
}
