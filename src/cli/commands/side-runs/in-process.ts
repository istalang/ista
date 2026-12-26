/**
 * The runner of what a command runs as it compiles (definition/run/side-programs.ts), in this
 * thread: the runtime's own, for whoever runs the toolchain inside a process of its own making, the
 * CLI's tests (cli.test-kit.ts), the examples' and the skill benchmark's graders. The executable's
 * runs side programs in a worker instead (side-runs/worker-runner.ts). Loaded on demand, so a
 * caller reading no project never loads the runtime and the std's natives.
 */

import type { SideProgramRunner } from '../../../definition/run/side-programs.ts';
import { memo } from '../../../foundation/structures/memo/index.ts';

/** Each fuel's runner, one a process, so programs checked on it can start from each other's checks. */
const sideRunners = new Map<number | undefined, SideProgramRunner>();

/** The runner of a command's side programs, each start spending `fuel` at most, if given. */
export async function loadedSideRunner(fuel?: number): Promise<SideProgramRunner> {
  const [{ sideProgramRunner }, { stdNatives }] = await Promise.all([
    import('../../../runtime/host/side-program.ts'),
    import('../../../stdlib/natives.ts'),
  ]);
  return memo(sideRunners, fuel, () =>
    sideProgramRunner(stdNatives, fuel === undefined ? {} : { fuel }),
  );
}
