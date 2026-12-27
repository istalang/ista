/**
 * The runner of side programs (definition/run/side-programs.ts): the build's compiled code, run in
 * process as a host starts a program (../program.ts), each start on its own, so one start's failure
 * leaves the others' ends whole; run now, each a simple call returning at once. The one module past
 * the runtime's own that compiles a Definition in process for a build (`.dependency-cruiser.mjs`),
 * so there is no second way to run code at build time.
 *
 * - **One policy for every side program** (orm-foundations design §2): each run refuses the clock,
 *   random values, the log and a host's externs (run/executions/refused-capabilities.ts), so what a
 *   build computes depends on its program and environment alone, and each start may spend `fuel`
 *   (§14), so a call that never ends fails as out of fuel rather than hanging the build. The
 *   leaves' codecs reach none of them.
 * - **Memory is its thread's to bound**: this runner runs where it is called, so what fuel doesn't
 *   price, a joined string and an `Int`'s size, is bounded only where a host runs it in a thread of
 *   a limited heap, as the executable does (cli/commands/side-runs/worker-runner.ts).
 * - **Its code names each register by its index**: none of it ships, and sharing names costs work
 *   quadratic in the registers an entry holds at once (codegen/registers/names.ts), which a
 *   constant written as a literal of thousands of items holds.
 * - **Each end says whether its run printed a trace** (`SideEnd.traced`), which the binding hears
 *   of the run (run/compiled/traces.ts).
 * - Its natives are given by the composition root: the runtime can't import the std's.
 */

import { keyedTablesOf } from '../../definition/run/program-identity.ts';
import { defaultSideFuel, type SideProgramRunner } from '../../definition/run/side-programs.ts';
import { realTime } from '../clock.ts';
import type { Natives } from '../natives/index.ts';
import { startLiveNow } from '../program.ts';
import { freshSeed } from '../random-draws.ts';
import { compiledInProcess } from '../run/compiled/in-process.ts';
import type { Refusing } from '../run/executions/refused-capabilities.ts';

/** What every side run refuses (the banner). */
const refusing: Refusing = new Set(['clock', 'random', 'log', 'host']);

/** The runner starting each side program's starts on `natives`, each spending `fuel` at most. */
export function sideProgramRunner(
  natives: Natives,
  { fuel = defaultSideFuel }: { readonly fuel?: number } = {},
): SideProgramRunner {
  return {
    run: ({ definition, keys, written }) => {
      const keyed = keyedTablesOf({ definition });
      const live = { code: compiledInProcess(definition, { written, naming: 'indexed' }) };
      return keys.map((key) => {
        // Neither is read: a side run refuses both; a start binds them all the same.
        let traced = false;
        const noted = () => {
          traced = true;
        };
        const binding = { natives, clock: realTime, seed: freshSeed(), refusing, traced: noted };
        const { end } = startLiveNow(keyed, binding, { function: key, budget: { fuel } }, live);
        return { end, traced };
      });
    },
  };
}
