/**
 * The statement record of one run, as its session keeps it (docs/work/playground/design.md §2.4):
 * a stream per start and per context (stream-steps.ts), told to the pages by the steps each
 * holds, and read by them a stretch or a stack at a time.
 *
 * - **Kept with the run** (run/run-kept.ts): it outlives the run's end and its runner, until the
 *   next clean start, so it is read with what the build kept of its names (build/record-names.ts),
 *   never by asking the runner.
 * - **Read as a page shows it:** a function and a variable by name, a statement by its line, a
 *   value by shown-values.ts. A future says what it is of as the session knows it when read: an
 *   external call by its number, which the calls know by the future it fills (run/calls.ts).
 * - **A context is named by its record** (design.md §4.2). The call a context runs is written as
 *   a call (`runtime.once("id") work(order)`), which the language makes a closure of: the first
 *   call of the person's code in a context's stream is that closure, and the first it makes is
 *   the function the context runs, with its first input.
 * - **A wait stands at a step:** the statement its call of the person's code stands at, whose
 *   stack is the wait's.
 */

import type { Site } from '../../../runtime/instance-state.ts';
import type { RecordEvent } from '../../../runtime/run/compiled/recording/events.ts';
import type { RecordNames } from '../../build/record-names.ts';
import type { EventOf } from '../../protocol/page-events.ts';
import { type RanBy, streamOf } from '../../protocol/ran-by.ts';
import type {
  RecordedStep,
  RecordedValue,
  StepsAnswer,
  VariablesAnswer,
} from '../../protocol/record-protocol.ts';
import { functionName, statementSite, variableName } from './named.ts';
import { type Reading, readValue } from './shown-values.ts';
import { type FrameHeld, type StepRead, StreamSteps } from './stream-steps.ts';

/** How many steps of each stream are kept, unless its session says. */
const stepsKept = 10_000;

export interface RecordSeams {
  readonly emit: (event: EventOf<'record'>) => void;
  /** The names of the build the run is of; none before a build, when nothing records. */
  readonly names: RecordNames | undefined;
  /** How many steps of each stream are kept; `stepsKept` unless said. */
  readonly size: number | undefined;
  /** The number of the external call filling the future `future` of `of`'s runs. */
  readonly callOf: (of: RanBy, future: number) => number | undefined;
  /** The context `name` runs `function_`, given `input` first, if anything. */
  readonly contextRuns: (name: string, function_: string, input: RecordedValue | undefined) => void;
}

interface Kept {
  readonly of: RanBy;
  readonly stream: StreamSteps;
  /** The frame of a context's first call of the person's code, until a call it made named it. */
  entry: number | undefined;
  /** Whether its context was named by it. */
  isNamed: boolean;
}

export class StatementRecord {
  readonly #seams: RecordSeams;
  readonly #streams = new Map<string, Kept>();

  constructor(seams: RecordSeams) {
    this.#seams = seams;
  }

  /** Keeps `events`, the next of `of`'s stream, and tells the steps it holds now. */
  heard(of: RanBy, events: readonly RecordEvent[]): void {
    const name = streamOf(of);
    let kept = this.#streams.get(name);
    if (kept === undefined) {
      kept = {
        of,
        stream: new StreamSteps(this.#seams.size ?? stepsKept),
        entry: undefined,
        isNamed: false,
      };
      this.#streams.set(name, kept);
    }
    for (const event of events) {
      kept.stream.heard(event);
      this.#names(kept, event);
    }
    this.#seams.emit({ kind: 'record', stream: name, ...kept.stream.span });
  }

  /** The first call of the person's code a context's own first one makes names it. */
  #names(kept: Kept, event: RecordEvent): void {
    const reading = this.#reading(kept);
    if (
      reading === undefined ||
      kept.isNamed ||
      !('context' in kept.of) ||
      event.kind !== 'call' ||
      event.library
    ) {
      return;
    }
    if (kept.entry === undefined) {
      kept.entry = event.frame;
      return;
    }
    if (event.parent !== kept.entry) {
      return;
    }
    kept.isNamed = true;
    const input = event.inputs?.[0];
    this.#seams.contextRuns(
      kept.of.context,
      functionName(reading.names, event.function),
      input === undefined ? undefined : readValue(input, reading),
    );
  }

  /** What reads a value of `kept`'s stream; none with no build's names. */
  #reading({ of, stream }: Kept): Reading | undefined {
    const { names, callOf } = this.#seams;
    return (
      names && {
        names,
        causeOf: (frame) => stream.causeOf(frame),
        callOf: (future) => callOf(of, future),
      }
    );
  }

  /**
   * The step of `of`'s stream a wait at `site` stands at: the statement the last call of the
   * person's code running on that line of that function stands at; none where the record holds no
   * such call's. By the line, since a wait is placed at what it awaits and a statement at its start.
   */
  standsAt(of: RanBy, site: Site | undefined): number | undefined {
    const kept = this.#streams.get(streamOf(of));
    const { names } = this.#seams;
    if (kept === undefined || names === undefined || site === undefined) {
      return undefined;
    }
    const standing = kept.stream.running.findLast((frame) => {
      const stands =
        frame.at === undefined ? undefined : statementSite(names, frame.function, frame.at);
      return stands?.function === site.function && stands.line === site.line;
    });
    return standing === undefined || standing.last < kept.stream.span.first
      ? undefined
      : standing.last;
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

  /** The stack at step `at` of the stream `stream`; none for a step it doesn't hold. */
  variables(stream: string, at: number): VariablesAnswer | undefined {
    const kept = this.#streams.get(stream);
    const reading = kept && this.#reading(kept);
    const stack = kept?.stream.stackAt(at);
    if (reading === undefined || stack === undefined) {
      return undefined;
    }
    return { step: at, stack: stack.map((frame) => frameRead(frame, reading)) };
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
