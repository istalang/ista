/**
 * The statement record of one run, as its session keeps it (docs/arch/playground.md, The record):
 * a stream per start and per context (protocol/record/stream-steps.ts), told to the pages by the steps each
 * holds, and read by them a stretch or a stack at a time.
 *
 * - **Kept with the run** (run/run-kept.ts): it outlives the run's end and its runner, until the
 *   next clean start, so it is read with what the build kept of its names (build/record-names.ts),
 *   never by asking the runner.
 * - **Read as a page shows it:** a function and a variable by name, a statement by its line, a
 *   value by shown-values.ts. A future says what it is of as the session knows it when read: an
 *   external call by its number, which the calls know by the future it fills (run/calls.ts).
 * - **What a context runs is said by its record and its build**. A context runs
 *   a block, the first call of the person's code in its stream. Where the build says that block
 *   is one call of a function (build/record-names.ts `soleCalls`: the short form
 *   `runtime.once("id") work(order)`, or the same in braces), the context runs that function,
 *   with the first input that call gave it; any other first call is named as itself, with its
 *   own first input: a longer block, which takes none, or a function a start of the page's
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

import type { Site } from '../../../runtime/instance-state.ts';
import type { RecordEvent, Shown } from '../../../runtime/run/compiled/recording/events.ts';
import type { WaitCause } from '../../../runtime/run/executions/waits.ts';
import type { RecordNames } from '../../build/record-names.ts';
import type { FrameOf } from '../../history/calls-told.ts';
import type { StepOutline } from '../../history/lines.ts';
import { framesWaitedFor } from '../../history/stepping.ts';
import type { Awaited } from '../../protocol/awaited.ts';
import type { EventOf } from '../../protocol/page-events.ts';
import { type RanBy, streamOf } from '../../protocol/ran-by.ts';
import type { FrameHeld } from '../../protocol/record/calls-held.ts';
import type {
  RecordedStep,
  RecordedValue,
  StepsAnswer,
  VariablesAnswer,
} from '../../protocol/record/record-protocol.ts';
import {
  type StepRead,
  type StepsKept,
  type StreamState,
  StreamSteps,
} from '../../protocol/record/stream-steps.ts';
import type { TimeTold } from '../../protocol/time-told.ts';
import { functionName, statementSite, variableName } from './named.ts';
import { type Reading, readValue } from './shown-values.ts';
import { TimersSet } from './timers-set.ts';

export interface RecordSeams {
  readonly emit: (event: EventOf<'record'>) => void;
  /** The clock. */
  readonly now: () => number;
  /** The names of the build the run is of; none before a build, when nothing records. */
  readonly names: RecordNames | undefined;
  /** How many steps of each stream are kept. */
  readonly size: StepsKept;
  /** What a future the runs of `of` hold is of by `cause`, said as what is awaited is. */
  readonly awaited: (of: RanBy, cause: TimeTold<WaitCause>) => Awaited;
  /** The context `name` runs `function_`, given `input` first, if anything. */
  readonly contextRuns: (name: string, function_: string, input: RecordedValue | undefined) => void;
}

interface Kept {
  readonly of: RanBy;
  readonly stream: StreamSteps;
  /** By step: the stack at each a moment stands on, as it stood then (the banner). */
  readonly stood: Map<number, readonly FrameHeld[]>;
  /** Whether what its context runs was said, and the block's frame while its one call is to come. */
  named: 'no' | 'yes' | { readonly block: number; readonly calls: number };
}

/** Where a stream stands: its last step, and the line of the person's code it is at. */
export interface StoodAt {
  readonly step: number | undefined;
  readonly site: Site | undefined;
}

export class StatementRecord {
  readonly #seams: RecordSeams;
  readonly #streams = new Map<string, Kept>();
  /** Where and when each timer was made. */
  readonly timersSet = new TimersSet();

  constructor(seams: RecordSeams) {
    this.#seams = seams;
  }

  /** Keeps `events`, the next of `of`'s stream, and tells the steps it holds now. */
  heard(of: RanBy, events: readonly RecordEvent[]): void {
    const kept = this.#kept(of);
    const { names, now } = this.#seams;
    for (const event of events) {
      kept.stream.heard(event);
      this.#names(kept, event);
      if (names !== undefined) {
        this.timersSet.heard(of, event, { stream: kept.stream, names, now: now() });
      }
    }
    this.#told(kept);
  }

  /** `of`'s stream stands as `state` says, its runs having told more than is kept meanwhile. */
  stands(of: RanBy, state: StreamState): void {
    const kept = this.#kept(of);
    kept.stream.stands(state);
    this.#told(kept);
  }

  /**
   * A moment stands where the stream of `of` stands now: its stack there is kept, whatever steps
   * the stream drops. Nothing of a stream not heard of.
   */
  momentAt(of: RanBy): StoodAt {
    const kept = this.#streams.get(streamOf(of));
    const last = this.stepNow(of);
    const { names } = this.#seams;
    if (kept === undefined || last === undefined) {
      return { step: undefined, site: undefined };
    }
    const stack = kept.stream.stackKept(last);
    if (stack !== undefined) {
      kept.stood.set(last, stack);
      const [oldest] = kept.stood.keys();
      if (kept.stood.size > this.#seams.size.authors && oldest !== undefined) {
        kept.stood.delete(oldest);
      }
    }
    const at = stack?.find((frame) => frame.at !== undefined);
    const site =
      names === undefined || at?.at === undefined
        ? undefined
        : statementSite(names, at.function, at.at);
    return { step: last, site };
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
    return names === undefined
      ? `function ${started}`
      : functionName(names, names.soleCalls[started] ?? started);
  }

  /** `of`'s stream, begun where it is the first heard of it. */
  #kept(of: RanBy): Kept {
    const name = streamOf(of);
    const known = this.#streams.get(name);
    if (known !== undefined) {
      return known;
    }
    const stream = new StreamSteps(this.#seams.size);
    const kept: Kept = {
      of,
      stream,
      stood: new Map(),
      named: 'context' in of ? 'no' : 'yes',
    };
    this.#streams.set(name, kept);
    return kept;
  }

  #told({ of, stream }: Kept): void {
    this.#seams.emit({ kind: 'record', stream: streamOf(of), ...stream.span });
  }

  /** Says what `kept`'s context runs, once `event` tells it (the banner). */
  #names(kept: Kept, event: RecordEvent): void {
    const { named, of } = kept;
    if (named === 'yes' || event.kind !== 'call' || event.whose === 'std' || !('context' in of)) {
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
    const input = event.inputs?.[0];
    this.#seams.contextRuns(
      of.context,
      functionName(reading.names, event.function),
      input === undefined ? undefined : readValue(input, reading),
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

  /** The steps held of the stream `stream` from `from` on, their values left out: what a step goes by. */
  outline(stream: string, from = 0): readonly StepOutline[] {
    const { names } = this.#seams;
    const { stream: kept } = this.#streams.get(stream) ?? {};
    return (kept?.read(from, kept.span.last) ?? []).map(({ step, event, function: called }) => {
      const { kind, frame } = event;
      if (kind === 'call') {
        return { step, frame, kind, parent: event.parent, whose: event.whose };
      }
      const isNamed = kind === 'statement' && names !== undefined && called !== undefined;
      return kind === 'statement'
        ? { step, frame, kind, site: isNamed ? statementSite(names, called, event.at) : undefined }
        : { step, frame, kind };
    });
  }

  /** By stream, the steps it holds: its last, and from which every one is kept. */
  get spans(): ReadonlyMap<string, StreamSteps['span']> {
    return new Map([...this.#streams].map(([name, { stream }]) => [name, stream.span]));
  }

  /** How many steps the streams but `stream` ran, those held no more among them. */
  stepsBeside(stream: string): number {
    return [...this.#streams]
      .filter(([name]) => name !== stream)
      .reduce((sum, [, kept]) => sum + kept.stream.span.last + 1, 0);
  }

  /** The frames of the stream `stream` at its step `step`, innermost first; none it doesn't hold. */
  framesAt(stream: string, step: number): readonly FrameOf[] {
    return this.#streams.get(stream)?.stream.stackAt(step) ?? [];
  }

  /**
   * The stack of the stream `stream` at the step `at.at`, or of its running frame `at.frame` as it
   * stands now; none for a step it holds no more that no moment stands on, or a frame that runs
   * no more.
   */
  variables(
    stream: string,
    at: { readonly at: number } | { readonly frame: number },
  ): VariablesAnswer | undefined {
    const kept = this.#streams.get(stream);
    const reading = kept && this.#reading(kept);
    const stack =
      'at' in at
        ? (kept?.stream.stackAt(at.at) ?? kept?.stood.get(at.at))
        : kept?.stream.stackOf(at.frame);
    if (kept === undefined || reading === undefined || stack === undefined) {
      return undefined;
    }
    const step = 'at' in at ? at.at : kept.stream.span.last;
    const waitedFor = framesWaitedFor(stack, this.outline(stream));
    return {
      step,
      stack: stack.map((frame) => ({
        ...frameRead(frame, reading),
        ...(waitedFor.has(frame.frame) ? { isWaitedFor: true } : {}),
      })),
    };
  }
}

/** `read` as a page steps through it. */
function stepRead(
  { step, event, function: called, changed }: StepRead,
  reading: Reading,
): RecordedStep {
  const { names } = reading;
  const at = { step, frame: event.frame };
  switch (event.kind) {
    case 'call':
      return {
        ...at,
        kind: 'call',
        function: functionName(names, event.function),
        parent: event.parent,
        whose: event.whose,
        inputs: event.inputs?.map((input) => readValue(input, reading)),
      };
    case 'statement':
      return {
        ...at,
        kind: 'statement',
        site: called === undefined ? undefined : statementSite(names, called, event.at),
        changed:
          called === undefined
            ? []
            : changed.map(({ variable, value }) => ({
                name: variableName(names, called, variable),
                value: readValue(value, reading),
              })),
      };
    case 'return':
      return { ...at, kind: 'return', value: readValue(event.value, reading) };
    default:
      return { ...at, kind: 'unwound' };
  }
}

function frameRead(held: FrameHeld, reading: Reading): VariablesAnswer['stack'][number] {
  const { names } = reading;
  return {
    frame: held.frame,
    function: functionName(names, held.function),
    whose: held.whose,
    site: held.at === undefined ? undefined : statementSite(names, held.function, held.at),
    variables: [...held.variables]
      .sort(([first], [second]) => first - second)
      .map(([variable, value]) => ({
        name: variableName(names, held.function, variable),
        value: readValue(value, reading),
      })),
  };
}
