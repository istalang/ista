/**
 * The runner of what a command runs as it compiles (definition/run/side-programs.ts): a constant's
 * call (§5.1), a manifest's among them (§13.2), so every command reading a project loads one. Loaded
 * on demand, so a command reading none (`init`, `--help`) never loads the runtime and the std's
 * natives.
 */

import type { SideProgramRunner } from '../../definition/run/side-programs.ts';
import { memo } from '../../foundation/structures/memo/index.ts';
import { processHeap } from '../../project/process/process-heap.ts';

/** Each fuel's runner, one a process, so programs checked on it can start from each other's checks. */
const sideRunners = new Map<number | undefined, SideProgramRunner>();

/** The runner of a command's side programs, each start spending `fuel` at most, if given. */
export async function loadedSideRunner(fuel?: number): Promise<SideProgramRunner> {
  const [{ sideProgramRunner }, { stdNatives }] = await Promise.all([
    import('../../runtime/host/side-program.ts'),
    import('../../stdlib/natives.ts'),
  ]);
  return memo(sideRunners, fuel, () =>
    sideProgramRunner(stdNatives, { heap: processHeap, ...(fuel !== undefined && { fuel }) }),
  );
}
