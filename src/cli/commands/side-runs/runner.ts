/**
 * The thread that runs side programs for a worker-backed runner (worker-runner.ts): the in-process
 * runner, in a worker whose heap has a limit, so a run keeping more than it may ends the worker and
 * never the toolchain. One for as long as it lives: the functions the build's side programs share
 * are written once and kept here, each under its slot's number (protocol.ts), until the caller says
 * its slot is gone.
 */

import { workerData } from 'node:worker_threads';
import type { WrittenSlot } from '../../../definition/run/written-functions.ts';
import { sideProgramRunner } from '../../../runtime/host/side-program.ts';
import { stdNatives } from '../../../stdlib/natives.ts';
import { type RunAnswer, type RunnerStart, type RunRequest, signals } from './protocol.ts';

const { port, flag, fuel } = workerData as RunnerStart;
const woken = new Int32Array(flag);
const runner = sideProgramRunner(stdNatives, fuel === undefined ? {} : { fuel });
const slots = new Map<number, WrittenSlot>();

/** The slot kept under `number`, made the first time a program names it. */
function slotOf(number: number): WrittenSlot {
  let slot = slots.get(number);
  if (slot === undefined) {
    slot = { written: undefined };
    slots.set(number, slot);
  }
  return slot;
}

port.on('message', ({ definition, keys, written, released }: RunRequest) => {
  for (const number of released) {
    slots.delete(number);
  }
  const ends = runner.run({
    definition,
    keys,
    written: written && new Map(written.map(([key, number]) => [key, slotOf(number)])),
  });
  port.postMessage({ ends } satisfies RunAnswer);
  Atomics.store(woken, 0, signals.answered);
  Atomics.notify(woken, 0);
});
