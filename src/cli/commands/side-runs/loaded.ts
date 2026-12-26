/**
 * The executable's runner of what a command runs as it compiles: the worker-backed one
 * (worker-runner.ts), made on demand, so a command reading no project (`init`, `--help`) starts no
 * thread, and one a fuel for the process, so programs checked on it can start from each other's
 * checks.
 */

import type { SideProgramRunner } from '../../../definition/run/side-programs.ts';
import { memo } from '../../../foundation/structures/memo/index.ts';

const runners = new Map<number | undefined, SideProgramRunner>();

/** The process's worker-backed runner of side programs, each start spending `fuel` at most, if given. */
export async function workerSideRunnerOf(fuel?: number): Promise<SideProgramRunner> {
  const { workerSideRunner } = await import('./worker-runner.ts');
  return memo(runners, fuel, () => workerSideRunner(fuel));
}
