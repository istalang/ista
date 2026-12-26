/**
 * The executable's runner of what a command runs as it compiles: the worker-backed one
 * (worker-runner.ts), made on demand, so a command reading no project (`init`, `--help`) starts no
 * thread, and one a fuel for the process, so programs checked on it can start from each other's
 * checks.
 */

import type { SideProgramRunner } from '../../../definition/run/side-programs.ts';
import { onePerFuel } from './per-fuel.ts';

/** The worker-backed runner of side programs, each start spending `fuel` at most, if given. */
export async function workerSideRunnerOf(fuel?: number): Promise<SideProgramRunner> {
  const { workerSideRunner } = await import('./worker-runner.ts');
  runnerOf ??= onePerFuel(workerSideRunner);
  return runnerOf(fuel);
}

let runnerOf: ((fuel?: number) => SideProgramRunner) | undefined;
