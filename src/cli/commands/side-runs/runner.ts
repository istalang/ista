/**
 * The thread that runs side programs for a worker-backed runner (worker-runner.ts): the in-process
 * runner, in a worker whose heap has a limit, so a run keeping more than it may ends the worker and
 * never the toolchain. One for as long as it lives: the functions the build's side programs share
 * are written once and kept here, each under its slot's number (protocol.ts), until the caller says
 * its slot is gone.
 */

import { workerData } from 'node:worker_threads';
import type { WrittenSlot } from '../../../definition/run/written-functions.ts';
import { memo } from '../../../foundation/structures/memo/index.ts';
import { sideProgramRunner } from '../../../runtime/host/side-program.ts';
import { stdNatives } from '../../../stdlib/natives.ts';
import { type RunAnswer, type RunnerStart, type RunRequest, signals } from './protocol.ts';

const { port, flag, fuel } = workerData as RunnerStart;
const woken = new Int32Array(flag);
const runner = sideProgramRunner(stdNatives, fuel === undefined ? {} : { fuel });
const slots = new Map<number, WrittenSlot>();

/** The slot kept under `number`, made the first time a program names it. */
function slotOf(number: number): WrittenSlot {
  return memo(slots, number, (): WrittenSlot => ({ written: undefined }));
}

/** How running what `request` asks ended; what it threw, where a bug of the toolchain's met it. */
function answerTo({ definition, keys, written }: RunRequest): RunAnswer {
  try {
    const slotsOf = written && new Map(written.map(([key, number]) => [key, slotOf(number)]));
    return { ends: runner.run({ definition, keys, written: slotsOf }) };
  } catch (threw) {
    return { threw };
  }
}

port.on('message', (request: RunRequest) => {
  for (const number of request.released) {
    slots.delete(number);
  }
  // An answer that can't cross (a value no message carries) crosses as the error saying so.
  const answer = answerTo(request);
  try {
    port.postMessage(answer);
  } catch (threw) {
    port.postMessage({ threw } satisfies RunAnswer);
  }
  Atomics.store(woken, 0, signals.answered);
  Atomics.notify(woken, 0);
});
