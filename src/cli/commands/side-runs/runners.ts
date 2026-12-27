/**
 * The runners of what a command runs as it compiles (definition/run/side-programs.ts), each made on
 * demand, so a command reading no project (`init`, `--help`) loads no runtime and starts no thread,
 * and one a fuel for the process: programs checked on one runner can start from each other's
 * checks, and a second would run what the first ran.
 *
 * - The executable's runs side programs in a worker (worker-runner.ts).
 * - Whoever runs the toolchain inside a process of its own making, the CLI's tests
 *   (cli.test-kit.ts), the examples' and the skill benchmark's graders, takes the runtime's own, in
 *   this thread.
 */

import type { SideProgramRunner } from '../../../definition/run/side-programs.ts';
import { memo } from '../../../foundation/structures/memo/index.ts';

const inWorker = new Map<number | undefined, SideProgramRunner>();
const inProcess = new Map<number | undefined, SideProgramRunner>();

/** The worker-backed runner of side programs, each start spending `fuel` at most, if given. */
export async function workerSideRunnerOf(fuel?: number): Promise<SideProgramRunner> {
  const { workerSideRunner } = await import('./worker-runner.ts');
  return memo(inWorker, fuel, () => workerSideRunner(fuel));
}

/** The in-process runner of side programs, each start spending `fuel` at most, if given. */
export async function inProcessSideRunner(fuel?: number): Promise<SideProgramRunner> {
  const [{ sideProgramRunner }, { stdNatives }] = await Promise.all([
    import('../../../runtime/host/side-program.ts'),
    import('../../../stdlib/natives.ts'),
  ]);
  return memo(inProcess, fuel, () =>
    sideProgramRunner(stdNatives, fuel === undefined ? {} : { fuel }),
  );
}
