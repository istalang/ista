/**
 * The runner of side programs for a toolchain running as a process (the `ista` executable, the
 * language server): the in-process runner (runtime/host/side-program.ts), in a worker thread whose
 * heap has a fixed limit, behind the same synchronous seam, so nothing above it knows.
 *
 * - **Why a worker.** Fuel bounds what code builds (foundation/language/fuel-units.ts), but two
 *   things it can't price by size, a string joined and then written out whole by its first read, and
 *   an `Int` of any size (§14, *Budgets*). A run keeping those took the toolchain down with it. In a
 *   worker the engine's own limit ends the run, a fixed one, and the toolchain reports it as a
 *   panic (5970) and goes on to the next constant on a fresh runner. A run growing without end
 *   always ends so; one keeping about as much as the limit may pass or not, by what the engine has
 *   collected.
 *   - Rejected, both built and measured (docs/work/done/compile-time-functions/research/
 *     spike-memory-bound.md): a look at the process's heap every so many units of fuel, which a
 *     burst inside one stretch escapes and whose limit depends on the collector's timing; pricing
 *     an `Int`'s result by its size, 38% on the Int loop benchmark.
 * - **The caller blocks**, as the checker runs a constant's call while it checks: it posts the
 *   program, waits on a shared flag (`Atomics.wait`) and takes the answer off the port
 *   (`receiveMessageOnPort`). A blocked thread hears no event, so a third thread, the supervisor,
 *   starts each runner and wakes the caller when one dies (supervisor.ts).
 * - **The first runner starts with the command**, when its runner is made, and loads while the
 *   command reads and parses: started at the first program it cost that program 140 ms, a manifest's
 *   one value 172 ms where the caller's thread takes 33 (docs/work/compile-time-functions/research/
 *   p21-measurement.md). A command running nothing pays a thread it never waits on.
 * - **One runner for as long as it lives**, the program and its answer crossing straight between it
 *   and the caller. The functions the build's side programs share are written once and kept in the
 *   runner; the caller names each kept slot by a number and tells the runner once the slot is
 *   collected, so a snapshot let go of lets go of what the runner kept for it.
 * - **A host with no such worker** (a browser: no memory limit on a worker, no blocking on a page's
 *   thread) composes the in-process runner, and has fuel and its charges alone.
 */

import {
  MessageChannel,
  type MessagePort,
  receiveMessageOnPort,
  Worker,
} from 'node:worker_threads';
import type {
  SideEnd,
  SideProgram,
  SideProgramRunner,
} from '../../../definition/run/side-programs.ts';
import { heapOverrunMessage } from '../../../foundation/language/failures/failure-messages.ts';
import {
  type RunAnswer,
  type RunnerStart,
  type RunRequest,
  type SupervisorStart,
  signals,
  workerFile,
} from './protocol.ts';
import { SlotNumbers } from './slot-numbers.ts';

/**
 * The megabytes a runner's heap may take: what a side run may keep. Above what the default fuel can
 * pay for (`defaultSideFuel` units at `mostBytesPerUnit`, 1.6 GB), so a run building what fuel prices
 * ends by its fuel, at the same point every time and with its trace, and the limit is left to what
 * fuel doesn't price (worker-runner.test.ts holds the two to each other). A build given more fuel
 * (`--constant-fuel`) may meet the limit first.
 */
export const runnerMemoryMb = 2048;

/** A live runner as its caller knows it: the port to it, and the numbers of the slots it keeps. */
interface LiveRunner {
  readonly port: MessagePort;
  readonly slots: SlotNumbers;
}

/** How every start of `program` ends where its run passed the runner's memory. */
function endsOutOfMemory({ keys }: SideProgram): readonly SideEnd[] {
  const failure = { kind: 'panicked', message: heapOverrunMessage, trace: '' } as const;
  return keys.map(() => ({ end: { kind: 'failed', failure }, traced: false }));
}

/** The thread starting runners of at most `runnerMemoryMb`, and the caller's port to it. */
function startedSupervisor(): MessagePort {
  const { port1, port2 } = new MessageChannel();
  const supervisor = new Worker(workerFile('supervisor'), {
    workerData: { port: port2, memoryMb: runnerMemoryMb } satisfies SupervisorStart,
    transferList: [port2],
  });
  // Neither keeps the process running once its own work is done.
  supervisor.unref();
  port1.unref();
  return port1;
}

class WorkerSideRunner implements SideProgramRunner {
  readonly #fuel: number | undefined;
  readonly #flag = new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT);
  readonly #woken = new Int32Array(this.#flag);
  readonly #supervisor = startedSupervisor();
  #live: LiveRunner | undefined;

  constructor(fuel: number | undefined) {
    this.#fuel = fuel;
    this.#live = this.#started();
  }

  readonly run = (program: SideProgram): readonly SideEnd[] => {
    // A runner that died since its last answer left its signal with nobody waiting: it is no
    // answer to this program, which goes to a fresh one.
    if (Atomics.exchange(this.#woken, 0, signals.waiting) !== signals.waiting) {
      this.#lost();
    }
    this.#live ??= this.#started();
    const runner = this.#live;
    const { definition, keys, written } = program;
    runner.port.postMessage({
      definition,
      keys,
      written: written && [...written].map(([key, slot]) => [key, runner.slots.of(slot)]),
      released: runner.slots.takeReleased(),
    } satisfies RunRequest);
    Atomics.wait(this.#woken, 0, signals.waiting);
    const signal = Atomics.exchange(this.#woken, 0, signals.waiting);
    if (signal === signals.answered) {
      const answer = receiveMessageOnPort(runner.port)?.message as RunAnswer;
      if ('threw' in answer) {
        // A bug of the toolchain's, met in the run: its own error, with the stack it had there.
        throw answer.threw;
      }
      return answer.ends;
    }
    this.#lost();
    if (signal === signals.outOfMemory) {
      return endsOutOfMemory(program);
    }
    throw new Error('The thread running a side program was lost without an answer.');
  };

  /** The runner is gone, and what it kept with it: the next program starts another. */
  #lost(): void {
    this.#live?.port.close();
    this.#live = undefined;
  }

  /** A runner the supervisor starts, which takes the programs posted to it once it is up. */
  #started(): LiveRunner {
    const { port1, port2 } = new MessageChannel();
    port1.unref();
    const start: RunnerStart = { port: port2, flag: this.#flag, fuel: this.#fuel };
    this.#supervisor.postMessage(start, [port2]);
    return { port: port1, slots: new SlotNumbers() };
  }
}

/** A runner of side programs in a worker, each start spending `fuel` at most, the default if none. */
export function workerSideRunner(fuel?: number): SideProgramRunner {
  return new WorkerSideRunner(fuel);
}
