/**
 * A runner in a web worker, as its session holds it: the page's counterpart of the package's
 * worker thread (`@istalang/ista/playground/node`). Killing it terminates the worker, so an
 * endless loop of the program's stops too, and nothing it was doing is heard of again.
 */

import type { RunnerHandle, Told } from '@istalang/ista/playground';

/** `worker`, which runs a runner (../runner-host.ts), as a session's runner. */
export function workerRunner(worker: Worker): RunnerHandle {
  let isKilled = false;
  return {
    send: (ask) => {
      if (!isKilled) {
        worker.postMessage(ask);
      }
    },
    receive: (heard) => {
      worker.addEventListener('message', ({ data }) => {
        if (!isKilled) {
          heard(data as Told);
        }
      });
      // A worker whose script fails to load, or that throws outside a turn, says nothing else.
      worker.addEventListener('error', (event) => {
        if (!isKilled) {
          heard({ kind: 'failed', message: event.message });
        }
      });
    },
    kill: () => {
      isKilled = true;
      worker.terminate();
    },
  };
}
