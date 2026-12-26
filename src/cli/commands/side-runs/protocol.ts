/**
 * What the three threads of a worker-backed side runner tell each other (worker-runner.ts): the
 * caller's, which blocks while a side program runs; the runner's, which runs it under a memory
 * limit; and the supervisor's, which starts runners and sees one die.
 *
 * - **A shared flag wakes the caller**, which can hear no message while it blocks: the runner sets
 *   it once its answer is on the port, the supervisor once the runner is gone.
 * - **A function kept written is named by a number**: its slot (definition/run/written-functions.ts)
 *   is an object of the caller's thread, which a message would copy, so the runner keeps one of its
 *   own under the number and fills that.
 */

import type { MessagePort } from 'node:worker_threads';
import type { LiveEnd } from '../../../definition/run/live-ends.ts';
import type { SideProgram } from '../../../definition/run/side-programs.ts';

/**
 * The file of the worker thread `name`, a neighbour of this module: `.ts` run from the sources,
 * `.js` built.
 */
export function workerFile(name: 'runner' | 'supervisor'): URL {
  const extension = import.meta.url.slice(import.meta.url.lastIndexOf('.'));
  return new URL(`./${name}${extension}`, import.meta.url);
}

/** The flag's values: nothing yet, an answer on the port, or the runner gone, and why. */
export const signals = { waiting: 0, answered: 1, outOfMemory: 2, died: 3 } as const;

/** What a runner is started with: its port to the caller, the flag, and each start's fuel. */
export interface RunnerStart {
  readonly port: MessagePort;
  readonly flag: SharedArrayBuffer;
  readonly fuel: number | undefined;
}

/** What a supervisor is started with: its port to the caller, and the megabytes a runner's heap may take. */
export interface SupervisorStart {
  readonly port: MessagePort;
  readonly memoryMb: number;
}

/** A side program to run, its kept functions by their slots' numbers, and the slots let go of since. */
export interface RunRequest {
  readonly definition: SideProgram['definition'];
  readonly keys: SideProgram['keys'];
  readonly written: readonly (readonly [key: bigint, slot: number])[] | undefined;
  readonly released: readonly number[];
}

/** How each start of the program asked for ended, or what running it threw, a bug of the toolchain's. */
export type RunAnswer = { readonly ends: readonly LiveEnd[] } | { readonly threw: unknown };
