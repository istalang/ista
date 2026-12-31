/**
 * The body of a start (§17.3), one for every way a host runs it: a paced run's starts, a host's
 * single one among them (paced-run.ts), and simple code run now (`startedNow`).
 *
 * - It is a generator yielding the future its root call gave, if it gave one, and given back what
 *   that settled to, so who waits, and on what, is its driver's: a paced run waits on its world,
 *   and simple code, giving its outcome at once, yields nothing.
 * - What crosses is JSON: arguments are decoded by the start entry, and the outcome encoded by
 *   the start's encoder, its type's codec, the moment the root call's outcome settles; an outcome
 *   JSON can't hold refuses the start, once the run finished.
 * - A host's misuse of a resolver panics the run, even in the step its root returned in
 *   (runtime/natives/run-capabilities.ts `HostFilling`).
 * - It ends once, as a `LiveEnd` (definition/run/live-ends.ts), its failure typed.
 * - The instances it reached go on as far as they can without waiting once it has ended, which
 *   is its driver's to run: the world's other starts run then too, and their panics are theirs.
 */

import { encodeJson } from '../../../definition/formats/codec.ts';
import type { LiveEnd } from '../../../definition/run/live-ends.ts';
import type { Value } from '../../../definition/values/values.ts';
import { failureMessage } from '../../../foundation/language/failures/failure-messages.ts';
import type { RunFailure } from '../../../foundation/language/failures/run-failure.ts';
import { thrownMessage } from '../../../foundation/structures/thrown.ts';
import { unreachable } from '../../../foundation/structures/unreachable.ts';
import type { LogRecord, StartOptions } from '../../instance-state.ts';
import { Future } from '../../run/objects/future.ts';
import type { Run } from '../../run/run.ts';
import type { HostEntry } from '../binding.ts';
import type { DurableWorld } from '../durable-world.ts';
import { keptOutcome } from '../instances/answering.ts';
import type { WorldProgram } from '../programs/program.ts';
import { functionNamed, jsonIn, jsonOut, startOf } from './starts.ts';

/**
 * What a host asks a start for: which function, with what JSON arguments, how it runs, and what it
 * binds (`HostEntry`).
 */
export interface StartRequest extends StartOptions, HostEntry {
  readonly function?: string | undefined;
  readonly arguments?: readonly unknown[];
}

/** A start's end, with the records it logged. */
export interface StartRun {
  readonly end: LiveEnd;
  readonly logs: readonly LogRecord[];
}

/** A start as its body runs it: the live run's name, and where its log records go. */
export interface LiveStart extends StartRequest {
  readonly name: string;
  readonly logged: (record: LogRecord) => void;
}

/** A start begun: its live run, and its body's steps, the future its root call gave, then its end. */
export interface Started {
  readonly run: Run;
  /** Given back what the future settled to, or nothing where it never did. */
  readonly steps: Generator<Future, LiveEnd, Value | undefined>;
}

/**
 * Begins a start of `program` as `start` says: its steps yield the future its root call gave, and
 * are given back what that settled to, if it did (the banner). A function no host
 * can start is refused before any run is made.
 */
export function starting(world: DurableWorld, program: WorldProgram, start: LiveStart): Started {
  const passed = start.arguments ?? [];
  const entry = startOf(program.tables, functionNamed(start), {
    count: passed.length,
    runs: 'run',
  });
  const run = world.liveRun(program, start.name, start.logged, start);
  return { run, steps: body(world, program, run, { entry, passed }) };
}

function* body(
  world: DurableWorld,
  { tables }: WorldProgram,
  run: Run,
  {
    entry,
    passed,
  }: { readonly entry: ReturnType<typeof startOf>; readonly passed: readonly unknown[] },
): Started['steps'] {
  try {
    // What the host passes is built here: the call holds it while it runs, as a caller would.
    const values = passed.map((each) => run.lifetimes.adopt(jsonIn(tables, each)));
    const given = run.callInstance({ kind: 'entry', function: entry.function }, values);
    run.lifetimes.letGo(...values);
    const outcome = given instanceof Future ? yield given : (given as Value);
    if (outcome === undefined) {
      return { kind: 'unsettled' };
    }
    // A host's misuse in the step its root returned in panics it all the same.
    run.arrivals.raiseMisuse();
    const { encode } = entry;
    const written =
      encode === undefined ? undefined : (run.callInstance(encode, [outcome]) as Value);
    const kept = keptOutcome(outcome);
    run.finish([given as Value]);
    world.endLive(run);
    const json = written === undefined ? undefined : jsonOut(tables, written);
    const encoded = json === undefined ? undefined : { outcome: json, text: encodeJson(json) };
    return { kind: 'finished', value: kept, encoded };
  } catch (error) {
    return failedEnd(world, run, error);
  } finally {
    world.endLive(run);
  }
}

/** Ends the live run `run`, which `error` failed: the end it is, its trace read before the run is gone. */
export function failedEnd(world: DurableWorld, run: Run, error: unknown): LiveEnd {
  const failure = run.traces.failureOf(error);
  endFailed(world, run, failure);
  return { kind: 'failed', failure };
}

/** A start of simple code, run now: its root call returns its outcome at once. */
export function startedNow(
  world: DurableWorld,
  program: WorldProgram,
  start: Omit<LiveStart, 'logged'>,
): StartRun {
  const logs: LogRecord[] = [];
  const { steps } = starting(world, program, { ...start, logged: (record) => logs.push(record) });
  const end = endOf(steps.next(), 'A simple start gave a future.');
  world.drain();
  return { end, logs };
}

/** The end a start's body reached at `step`, which is a bug named `otherwise` if it waits on. */
export function endOf(step: IteratorResult<Future, LiveEnd>, otherwise: string): LiveEnd {
  return step.done === true ? step.value : unreachable(otherwise);
}

/** Ends `run`, which failed. A host value its host then fails to release is told with `failure`, which is never lost. */
function endFailed(world: DurableWorld, run: Run, failure: RunFailure): void {
  try {
    world.endLive(run);
  } catch (error) {
    const why = thrownMessage(error);
    throw new Error(
      `A run failed, and its host then failed to release what it held (${why}): ${failureMessage(failure)}\n${failure.trace}`,
      { cause: error },
    );
  }
}
