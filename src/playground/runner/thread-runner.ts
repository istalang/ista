/**
 * A runner in a worker thread, Node's: what `ista dev` and a test of a whole run hold
 * (`@istalang/ista/playground/node`). Killing it terminates the thread, so an endless loop of the
 * program's stops too, and nothing it was doing is heard of again.
 *
 * Its stand-ins keep their files in a folder of this runner's alone (`Base.scratch`), so each
 * clean start finds it empty: named here, made by the thread when a stand-in first asks for it
 * (runner-entry.ts), and removed here once the thread is gone, which is when nothing holds a file
 * of it open.
 *
 * The thread runs runner-entry.ts, a neighbour of this module: `.ts` run from the sources, `.js`
 * built, as the build's side runs find theirs (cli/commands/side-runs/protocol.ts).
 */

import { randomUUID } from 'node:crypto';
import { rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { neighbourModule } from '../../foundation/language/names/module-addresses.ts';
import type { RunnerHandle } from '../protocol/runner/runner-channel.ts';
import { runnerAt } from './runner-handle.ts';

/** What a runner's thread is started with. */
export interface RunnerThreadData {
  /** The folder its stand-ins' folders are made in, not made yet. */
  readonly scratch: string;
}

/**
 * A new runner in a thread of its own, its stand-ins' folder inside `scratches`: the machine's
 * temporary folder, unless whoever runs the playground gives one it removes itself.
 */
export function threadRunner(scratches: string = tmpdir()): RunnerHandle {
  const scratch = join(scratches, `ista-runner-${randomUUID()}`);
  const worker = new Worker(neighbourModule(import.meta.url, 'runner-entry'), {
    workerData: { scratch } satisfies RunnerThreadData,
  });
  // A session that lets go of its runner doesn't keep its process running.
  worker.unref();
  return runnerAt({
    post: (ask) => worker.postMessage(ask),
    onTold: (heard) => worker.on('message', heard),
    onFailed: (failed) => {
      worker.on('error', (error) => failed(error.stack ?? error.message));
      // A thread gone with no error is one its own code ended: a host module's `process.exit`,
      // which ends the thread alone. A killed runner's end is heard by nobody (runner-handle.ts).
      worker.on('exit', (code) =>
        failed(
          `The runner's thread ended (exit code ${code}), as a host module's process.exit ends it.`,
        ),
      );
    },
    end: () => {
      worker
        .terminate()
        .then(() => rmSync(scratch, { recursive: true, force: true }))
        .catch(() => undefined);
    },
  });
}
