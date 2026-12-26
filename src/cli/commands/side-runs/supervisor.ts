/**
 * The thread that starts a worker-backed runner's runners and sees one die (worker-runner.ts). The
 * caller blocks while a side program runs, so it hears no event of the runner's; this thread, whose
 * loop is free, hears it leave, says why on the flag and wakes the caller. It does nothing else: a
 * program and its answer go between the caller and the runner directly.
 */

import { Worker, workerData } from 'node:worker_threads';
import { type RunnerStart, type SupervisorStart, signals } from './protocol.ts';

const { port, memoryMb } = workerData as SupervisorStart;

/** What V8 calls a worker ended by its heap's limit. */
const outOfMemory = 'ERR_WORKER_OUT_OF_MEMORY';

port.on('message', (start: RunnerStart) => {
  const woken = new Int32Array(start.flag);
  const runner = new Worker(new URL(`./runner${extensionHere}`, import.meta.url), {
    workerData: start,
    transferList: [start.port],
    resourceLimits: { maxOldGenerationSizeMb: memoryMb },
  });
  // A runner leaves once: by an error, then its exit, of which the first alone wakes the caller,
  // which may be waiting on the next runner by the second.
  let gone = false;
  const left = (signal: number) => {
    if (!gone) {
      gone = true;
      Atomics.store(woken, 0, signal);
      Atomics.notify(woken, 0);
    }
  };
  runner.on('error', (error: NodeJS.ErrnoException) => {
    left(error.code === outOfMemory ? signals.outOfMemory : signals.died);
  });
  runner.on('exit', () => {
    left(signals.died);
  });
});

/** This module's extension, its neighbours': `.ts` run from the sources, `.js` built. */
const extensionHere = import.meta.url.slice(import.meta.url.lastIndexOf('.'));
