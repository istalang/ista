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
 *   with the first input that call gave it; any other block is named as itself. Rejected: naming
 *   it by the first call the block happens to make, which is a helper's in a longer block.
 * - **A wait's stack is its frame's, as it stands:** the runtime names the frame in the wait
 *   (`Wait.frame`), and the stream reads the calls running now from it, which it keeps whatever
 *   it dropped. Rejected: the wait saying a step, a number of the window's that leaves it while
 *   the wait stands.
 * - **A stream's own call is the outermost call of the person's code running in it:** a start's
 *   function, a context's block, and each call into a context after that; where it returns the
 *   future of an async call (a context's block gives its one call's), that call from then on,
 *   so what it returned is the value awaited through, never a future. Its `return` is the
 *   one telling of what a context at rest returned, which the runtime tells as waiting on
 *   nothing; it is asked for as the stream next stands (`takeReturned`), so one a run read back
 *   undid (`restored`) is never told. A stream told whole (`stands`) says its own call ended
 *   where it runs no more, with its value only while that step is held.
 */

import type { Site } from '../../../runtime/instance-state.ts';
import type { RecordEvent, Shown } from '../../../runtime/run/compiled/recording/events.ts';
import type { WaitCause } from '../../../runtime/run/executions/waits.ts';
import type { RecordNames } from '../../build/record-names.ts';
import type { Awaited } from '../../protocol/awaited.ts';
import type { EventOf } from '../../protocol/page-events.ts';
import { type RanBy, streamOf } from '../../protocol/ran-by.ts';
import type {
  RecordedStep,
  RecordedValue,
  StepsAnswer,
  VariablesAnswer,
} from '../../protocol/record/record-protocol.ts';
import {
  type FrameHeld,
  type StepRead,
  type StreamState,
  StreamSteps,
} from '../../protocol/record/stream-steps.ts';
import type { TimeTold } from '../../protocol/time-told.ts';
import { functionName, statementSite, variableName } from './named.ts';
import { type Reading, readValue } from './shown-values.ts';

export interface RecordSeams {
  readonly emit: (event: EventOf<'record'>) => void;
  /** The names of the build the run is of; none before a build, when nothing records. */
  readonly names: RecordNames | undefined;
  /** How many steps of each stream are kept. */
  readonly size: number;
  /** What the runs of `of` await by `cause`, as a wait on it is told. */
  readonly awaited: (of: RanBy, cause: TimeTold<WaitCause>) => Awaited;
  /** The context `name` runs `function_`, given `input` first, if anything. */
  readonly contextRuns: (name: string, function_: string, input: RecordedValue | undefined) => void;
}

interface Kept {
  readonly of: RanBy;
  readonly stream: StreamSteps;
  /** Whether what its context runs was said, and the block's frame while its one call is to come. */
  named: 'no' | 'yes' | { readonly block: number; readonly calls: number };
  /** Its own call while it runs (the banner), and as the stream last stood. */
  own: OwnCall | undefined;
  ownAsStood: OwnCall | undefined;
  /** What its own call returned since the stream last stood; `value` none where it is not held. */
  returned: { readonly value: Shown | undefined } | undefined;
}

/**
 * A stream's own call, by its frame, with the last call it made and what that returned, once it
 * did: the call whose future a block gives as its value has often ended before the block has.
 */
interface OwnCall {
  readonly frame: number;
  readonly made?: { readonly frame: number; readonly returned?: { readonly value: Shown } };
}

/** Where a stream stands: its last step, and the line of the person's code it is at. */
export interface StoodAt {
  readonly step: number | undefined;
  readonly site: Site | undefined;
}

export class StatementRecord {
  readonly #seams: RecordSeams;
  readonly #streams = new Map<string, Kept>();

  constructor(seams: RecordSeams) {
    this.#seams = seams;
  }

  /** Keeps `events`, the next of `of`'s stream, and tells the steps it holds now. */
  heard(of: RanBy, events: readonly RecordEvent[]): void {
    const kept = this.#kept(of);
    for (const event of events) {
      kept.stream.heard(event);
      this.#names(kept, event);
      ownCallHeard(kept, event);
    }
    this.#told(kept);
  }

  /** `of`'s stream stands as `state` says, its runs having told more than is kept meanwhile. */
  stands(of: RanBy, state: StreamState): void {
    const kept = this.#kept(of);
    kept.stream.stands(state);
    const { own, stream } = kept;
    if (own !== undefined && stream.stackOf(own.frame) === undefined) {
      const { first, last } = stream.span;
      const ended = stream
        .read(first, last)
        .findLast(({ event }) => event.kind === 'return' && event.frame === own.frame)?.event;
      kept.own = undefined;
      kept.returned = { value: ended?.kind === 'return' ? ended.value : undefined };
    }
    this.#told(kept);
  }

  /** Where the stream of `of` stands now; nothing of one not heard of. */
  stoodAt(of: RanBy): StoodAt {
    const kept = this.#streams.get(streamOf(of));
    const { last = -1 } = kept?.stream.span ?? {};
    const { names } = this.#seams;
    if (kept === undefined || last < 0) {
      return { step: undefined, site: undefined };
    }
    const at = kept.stream.stackAt(last)?.find((frame) => !frame.library && frame.at !== undefined);
    const site =
      names === undefined || at?.at === undefined
        ? undefined
        : statementSite(names, at.function, at.at);
    return { step: last, site };
  }

  /**
   * What the own call of `of`'s stream returned since this was last asked, if it did: asked as the
   * stream stands (a commit, a start's end), which is what a run read back goes back to.
   */
  takeReturned(of: RanBy): { readonly value: RecordedValue | undefined } | undefined {
    const kept = this.#streams.get(streamOf(of));
    const returned = kept?.returned;
    if (kept === undefined) {
      return undefined;
    }
    kept.returned = undefined;
    kept.ownAsStood = kept.own;
    const reading = this.#reading(kept);
    return (
      returned && {
        value:
          returned.value === undefined || reading === undefined
            ? undefined
            : readValue(returned.value, reading),
      }
    );
  }

  /** `of`'s stream, begun where it is the first heard of it. */
  #kept(of: RanBy): Kept {
    const name = streamOf(of);
    const kept = this.#streams.get(name) ?? {
      of,
      stream: new StreamSteps(this.#seams.size),
      named: 'context' in of ? 'no' : 'yes',
      own: undefined,
      ownAsStood: undefined,
      returned: undefined,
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
    if (named === 'yes' || event.kind !== 'call' || event.library || !('context' in of)) {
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
    const input = isItsCall ? event.inputs?.[0] : undefined;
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

  /**
   * The stack of the stream `stream` at the step `at.at`, or of its running frame `at.frame` as it
   * stands now; none for a step it doesn't hold, or a frame that runs no more.
   */
  variables(
    stream: string,
    at: { readonly at: number } | { readonly frame: number },
  ): VariablesAnswer | undefined {
    const kept = this.#streams.get(stream);
    const reading = kept && this.#reading(kept);
    const stack = 'at' in at ? kept?.stream.stackAt(at.at) : kept?.stream.stackOf(at.frame);
    if (kept === undefined || reading === undefined || stack === undefined) {
      return undefined;
    }
    const step = 'at' in at ? at.at : kept.stream.span.last;
    return { step, stack: stack.map((frame) => frameRead(frame, reading)) };
  }
}

/** Follows `kept`'s own call through `event` (the banner). */
function ownCallHeard(kept: Kept, event: RecordEvent): void {
  const { own } = kept;
  if (event.kind === 'restored') {
    kept.own = kept.ownAsStood;
    kept.returned = undefined;
  } else if (event.kind === 'call') {
    kept.own = withCall(own, event);
  } else if (event.kind === 'return' && event.frame === own?.made?.frame) {
    kept.own = { frame: own.frame, made: { ...own.made, returned: { value: event.value } } };
  } else if (event.kind === 'unwound' && event.frame === own?.frame) {
    kept.own = undefined;
  } else if (event.kind === 'return' && event.frame === own?.frame) {
    kept.own = undefined;
    ownCallReturned(kept, own, event.value);
  }
}

/** `own` once the call `event` tells was made: the first of the person's is it, one it makes its last. */
function withCall(
  own: OwnCall | undefined,
  event: Extract<RecordEvent, { kind: 'call' }>,
): OwnCall | undefined {
  if (own === undefined) {
    return event.library ? undefined : { frame: event.frame };
  }
  return event.parent === own.frame ? { frame: own.frame, made: { frame: event.frame } } : own;
}

/**
 * `kept`'s own call `own` returned `value`. Where that is the future of a call, the call goes on
 * as its own while it runs, and else gave the value: known where it is the last one `own` made.
 */
function ownCallReturned(kept: Kept, own: OwnCall, value: Shown): void {
  const given =
    value !== null && typeof value === 'object' && value.kind === 'future'
      ? value.frame
      : undefined;
  if (given === undefined) {
    kept.returned = { value };
  } else if (kept.stream.stackOf(given) !== undefined) {
    kept.own = { frame: given };
  } else if (given === own.made?.frame && own.made.returned !== undefined) {
    ownCallReturned(kept, { frame: given }, own.made.returned.value);
  } else {
    kept.returned = { value: undefined };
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
        library: event.library,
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
    library: held.library,
    site: held.at === undefined ? undefined : statementSite(names, held.function, held.at),
    variables: [...held.variables]
      .sort(([first], [second]) => first - second)
      .map(([variable, value]) => ({
        name: variableName(names, held.function, variable),
        value: readValue(value, reading),
      })),
  };
}
