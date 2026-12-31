/**
 * The module a runner's worker thread runs (thread-runner.ts starts it by its file): the runner on
 * the thread's port to its session. A web worker's entry is its page's to write, on the same
 * `runner` (runner.ts).
 */

import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { parentPort, workerData } from 'node:worker_threads';
import { platformImport } from '../../runtime/host/boundary/module-import.ts';
import type { Told } from '../protocol/runner/runner-told.ts';
import type { Ask } from '../protocol/runner/runner-turns.ts';
import { runner } from './runner.ts';
import type { RunnerThreadData } from './thread-runner.ts';

if (parentPort === null) {
  throw new Error('A runner is started as a worker thread, by its session.');
}

const port = parentPort;

const { scratch } = workerData as RunnerThreadData;

runner(
  {
    send: (told: Told) => port.postMessage(told),
    receive: (heard) => port.on('message', (ask: Ask) => heard(ask)),
  },
  platformImport,
  (place) => {
    const folder = join(scratch, String(place));
    mkdirSync(folder, { recursive: true });
    return folder;
  },
);
