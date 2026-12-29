/**
 * A runner in a worker thread, Node's: what `ista dev` and a test of a whole run hold
 * (`@istalang/ista/playground/node`). Killing it terminates the thread, so an endless loop of the
 * program's stops too, and nothing it was doing is heard of again.
 *
 * The thread runs runner-entry.ts, a neighbour of this module: `.ts` run from the sources, `.js`
 * built, as the build's side runs find theirs (cli/commands/side-runs/protocol.ts).
 */

import { Worker } from 'node:worker_threads';
import type { RunnerHandle } from '../protocol/runner-channel.ts';
import type { Told } from '../protocol/runner-told.ts';

/** A new runner in a thread of its own. */
export function threadRunner(): RunnerHandle {
  const extension = import.meta.url.slice(import.meta.url.lastIndexOf('.'));
  const worker = new Worker(new URL(`./runner-entry${extension}`, import.meta.url));
  let isKilled = false;
  // A session that lets go of its runner doesn't keep its process running.
  worker.unref();
  return {
    send: (ask) => {
      if (!isKilled) {
        worker.postMessage(ask);
      }
    },
    receive: (heard) => {
      worker.on('message', (told: Told) => {
        if (!isKilled) {
          heard(told);
        }
      });
      worker.on('error', (error) => {
        if (!isKilled) {
          heard({ kind: 'failed', message: error.stack ?? error.message });
        }
      });
    },
    kill: () => {
      isKilled = true;
      worker.terminate().catch(() => undefined);
    },
  };
}
