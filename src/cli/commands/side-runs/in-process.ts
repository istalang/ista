/**
 * The runner of what a command runs as it compiles (definition/run/side-programs.ts), in this
 * thread: the runtime's own, for whoever runs the toolchain inside a process of its own making, the
 * CLI's tests (cli.test-kit.ts), the examples' and the skill benchmark's graders. The executable's
 * runs side programs in a worker instead (side-runs/worker-runner.ts). Loaded on demand, so a
 * caller reading no project never loads the runtime and the std's natives.
 */

import type { SideProgramRunner } from '../../../definition/run/side-programs.ts';
import { onePerFuel } from './per-fuel.ts';

/** The in-process runner of side programs, each start spending `fuel` at most, if given. */
export async function inProcessSideRunner(fuel?: number): Promise<SideProgramRunner> {
  const [{ sideProgramRunner }, { stdNatives }] = await Promise.all([
    import('../../../runtime/host/side-program.ts'),
    import('../../../stdlib/natives.ts'),
  ]);
  runnerOf ??= onePerFuel((given) =>
    sideProgramRunner(stdNatives, given === undefined ? {} : { fuel: given }),
  );
  return runnerOf(fuel);
}

let runnerOf: ((fuel?: number) => SideProgramRunner) | undefined;
