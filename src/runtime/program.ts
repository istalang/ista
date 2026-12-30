/**
 * Starting a compiled program's live code, as a host does (§17.3; ir-first design, decision 10):
 * the one host binding (host/binding/index.ts), with a store of the start's own, serves `ista
 * build`'s output (`@istalang/ista/live`) and the goldens as a host's runtime serves `ista run`.
 *
 * - A start is given the program's code, compiled once: a built program's when it was built
 *   (live/program.ts), a program in process by its caller (run/compiled/in-process.ts); so the
 *   runtime library a browser loads reaches no codegen. Each start is a run of its own.
 * - A start runs the start entry its key names, `main`'s with none (host/entries/starts.ts), with
 *   the host's JSON arguments, and drives the run until the outcome settles: what is ready first,
 *   then what arrives from a host, then the clock to the next timer, while anything is left to wait
 *   for. It ends as a `LiveEnd` (definition/run/live-ends.ts): its value with the JSON its start
 *   encoded, or its typed failure.
 * - A start is its own host, so what a runtime tells its host a start gives with its end: the
 *   records logged and the instances that panicked with no call hearing them (§17.1). It is not
 *   `createRuntime` over a memory store, whose programs compile Definitions and read legends
 *   (host/programs/known-programs.ts), which a browser's bundle of a built program would carry.
 * - A host that decides what happens next runs its starts as one paced run instead (`paceLive`).
 */

import type { KeyedTables } from '../definition/run/run-tables.ts';
import type { HostBinding, HostEntry, ReportedPanic } from './host/binding/index.ts';
import { EntryWorlds } from './host/entries/entry-worlds.ts';
import type { StartRequest, StartRun } from './host/entries/live-start.ts';
import { PacedRun, type PacedTold } from './host/entries/paced-run.ts';
import { deployed } from './host/entries/programs.ts';
import { onlyProgram } from './host/programs/known-programs.ts';
import type { LogRecord } from './instance-state.ts';
import type { CompiledProgram } from './run/compiled/instantiation.ts';
import { memoryStore } from './store.ts';

/**
 * What a start is bound to: a host binding but for the store and reports, its own (`startLive`), and
 * the budget, its entry's.
 */
type StartBinding = Omit<HostBinding, 'store' | 'reports' | 'budget'>;

/** What a start asks for (`StartRequest`), and the run's name, `run` without one. */
export interface Start extends StartRequest {
  readonly name?: string;
}

/** An instance that panicked with no call hearing it, as a runtime tells its host (§17.1). */
interface UnheardPanic extends ReportedPanic {
  readonly instance: string;
}

/** How a start ended, with what its world told of the instances no call of it heard. */
export interface LiveRun extends StartRun {
  readonly panics: readonly UnheardPanic[];
}

/** The code a start runs. */
export interface LiveCode {
  readonly code: CompiledProgram;
  /**
   * The code each run read back from a snapshot runs: `code`, but in a test of two builds of one
   * Definition (docs/work/done/ir-first/contracts.md), which gives another.
   */
  readonly readBack?: () => CompiledProgram;
}

/**
 * Starts `keyed`'s live code as `start` says, bound by `binding`, running `live`'s code; how it
 * ended. The ista instances it reaches are the world's, in a store of their own that ends with
 * the start, committed at every await as any host's are (§14).
 */
export async function startLive(
  keyed: KeyedTables,
  binding: StartBinding,
  start: Start,
  live: LiveCode,
): Promise<LiveRun> {
  const { started, told, name, request } = deployedStart(keyed, binding, start, live);
  return withTold(await started.startRun(name, request), told);
}

/**
 * `startLive` of simple code, run now rather than on a turn of its own (host/entries/programs.ts):
 * the build's side calls, run while the program is checked.
 */
export function startLiveNow(
  keyed: KeyedTables,
  binding: StartBinding,
  start: Start,
  live: LiveCode,
): LiveRun {
  const { started, told, name, request } = deployedStart(keyed, binding, start, live);
  return withTold(started.startRunNow(name, request), told);
}

/**
 * What a paced run is bound to: a host binding with what its one entry binds, the externs and the
 * budget of every start in it; its store is its own, as a start's.
 */
export type PacedBinding = Omit<HostBinding, 'store' | 'budget'> & HostEntry;

/**
 * A paced run of `keyed`'s live code, bound by `binding`, running `live`'s code: every start and
 * context call a host makes of it shares one world over a store of its own, let on as the host
 * admits (host/entries/paced-run.ts), which `told` hears beside the binding's reports.
 */
export function paceLive(
  keyed: KeyedTables,
  { externs, budget, ...binding }: PacedBinding,
  live: LiveCode,
  told: PacedTold,
): PacedRun {
  const { program, entryWorlds } = ownWorlds(keyed, binding, live);
  const entry = {
    ...(externs === undefined ? {} : { externs }),
    ...(budget === undefined ? {} : { budget }),
  };
  return new PacedRun(entryWorlds.world(entry, { running: program }), program, told);
}

/**
 * The worlds of `keyed`'s live code, running `live`'s, over a store of their own, bound by
 * `binding`: what a start and a paced run alike are made over.
 */
function ownWorlds(
  { tables, hash }: KeyedTables,
  binding: Omit<HostBinding, 'store' | 'budget'>,
  { code, readBack }: LiveCode,
) {
  const program = { tables, hash, code };
  const entryWorlds = new EntryWorlds(
    { ...binding, store: memoryStore() },
    onlyProgram(() => (readBack === undefined ? program : { ...program, code: readBack() })),
  );
  return { program, entryWorlds };
}

/** `keyed`'s live code deployed as `start` asks, on a store of its own, what its world tells kept. */
function deployedStart(keyed: KeyedTables, binding: StartBinding, start: Start, live: LiveCode) {
  const told = { logs: [] as LogRecord[], panics: [] as UnheardPanic[] };
  const { name = 'run', ...request } = start;
  const reports: HostBinding['reports'] = {
    logs: (records) => told.logs.push(...records),
    panicked: (instance, { message, trace }) => told.panics.push({ instance, message, trace }),
  };
  const { program, entryWorlds } = ownWorlds(keyed, { ...binding, reports }, live);
  return { started: deployed(entryWorlds, program), told, name, request };
}

/** A start's end, with what the world told before it and what its run logged. */
function withTold({ end, logs }: StartRun, told: Omit<LiveRun, 'end'>): LiveRun {
  return { end, logs: [...told.logs, ...logs], panics: told.panics };
}
