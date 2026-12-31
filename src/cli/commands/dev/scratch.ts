/**
 * The folder `ista dev` gives its runners' stand-ins to keep files in
 * (docs/arch/playground-plugins.md, `Base.scratch`): one a run, in the machine's temporary folder,
 * removed when the process ends.
 *
 * - **A signal ends the process through its exit:** Node ends one on `SIGINT`, `SIGTERM` or
 *   `SIGHUP` (a terminal closed) without telling `exit` unless something listens, and `ista dev`
 *   is ended by one, so each is listened for and ends the process with the code Node itself
 *   would give.
 * - **Removed whole, once, here.** A runner removes its own folder inside it as it ends
 *   (playground/runner/thread-runner.ts); what a runner killed with the process left is removed
 *   with the rest.
 */

import { mkdtempSync, rmSync } from 'node:fs';
import { constants, tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';

/** What of a process the folder's life hangs on. */
export interface Lifetime {
  readonly once: (event: 'exit' | (typeof ending)[number], listener: () => void) => unknown;
  readonly exit: (code: number) => void;
}

/** The signals that end `ista dev`. */
const ending = ['SIGINT', 'SIGTERM', 'SIGHUP'] as const;

/** What Node adds to a signal's number for the exit code of a process it ended. */
const signalled = 128;

/** A new folder, removed with everything in it when the process `lifetime` is of ends. */
export function scratchFolder(lifetime: Lifetime = process): string {
  const folder = mkdtempSync(join(tmpdir(), 'ista-dev-'));
  lifetime.once('exit', () => rmSync(folder, { recursive: true, force: true }));
  for (const signal of ending) {
    lifetime.once(signal, () => lifetime.exit(signalled + constants.signals[signal]));
  }
  return folder;
}
