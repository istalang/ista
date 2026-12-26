/**
 * How much work a run of the built `ista` does, counted and never timed: how many times V8 entered
 * a block of the build's code (`NODE_V8_COVERAGE`), so a test of how work grows with its input says
 * the same on a loaded machine as on an idle one.
 *
 * - **Run without a JIT** (`--jitless`): optimized code stops counting, so a hot loop, the very
 *   work a growth test looks for, counted less the more it ran. Measured with the JIT on, a
 *   quadratic walk's count fell as its input grew fourfold.
 * - **Counted by block**, not by call: a loop over n items counts n, whoever's function it is in.
 *   A built-in walking n items in one call (a spread, `includes`) counts once.
 * - **Only the build's own code** (`dist/`), by its file: a dependency's or Node's isn't the work
 *   under test, and a test of one phase's work sums that phase's folders (`blocksIn`). A file's
 *   count is its own blocks', not those of what it calls.
 * - **A process each**, so runs compared start alike, and may run side by side.
 * - **Rejected: CPU time** (`process.cpuUsage`, as stdlib/strings/linearity.sweep.test.ts takes
 *   it), which needs several samples and a wide margin; and counting calls of chosen functions
 *   through mocks, which names the places a fix touched and misses the next one.
 */

import { execFile } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { env, execPath } from 'node:process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { builtCli, distRoot } from './built-modules.test-kit.ts';
import { longTestTimeout } from './timeouts.ts';

const run = promisify(execFile);

/** What V8 writes of one process: each script's functions, each range of one with its count. */
interface Coverage {
  readonly result: readonly {
    readonly url: string;
    readonly functions: readonly { readonly ranges: readonly { readonly count: number }[] }[];
  }[];
}

/** How many blocks of each of the build's files ran, by the file's path under `dist/`. */
export type BlocksRun = ReadonlyMap<string, number>;

/** The blocks of the build that ran in `ista args`, run in `cwd`; throws where it fails. */
export async function blocksRunBy(cwd: string, ...args: string[]): Promise<BlocksRun> {
  const counts = mkdtempSync(join(tmpdir(), 'ista-work-'));
  try {
    await run(execPath, ['--jitless', builtCli(), ...args], {
      cwd,
      env: { ...env, ...Object.fromEntries([['NODE_V8_COVERAGE', counts]]) },
      timeout: longTestTimeout,
    });
    const build = fileURLToPath(distRoot());
    const ran = new Map<string, number>();
    for (const file of readdirSync(counts)) {
      const { result } = JSON.parse(readFileSync(join(counts, file), 'utf8')) as Coverage;
      for (const { url, functions } of result.filter((each) => each.url.includes(build))) {
        const path = url.slice(url.indexOf(build) + build.length);
        const blocks = functions
          .flatMap(({ ranges }) => ranges)
          .reduce((sum, { count }) => sum + count, 0);
        ran.set(path, (ran.get(path) ?? 0) + blocks);
      }
    }
    return ran;
  } finally {
    rmSync(counts, { recursive: true, force: true });
  }
}

/** How many of `ran` are blocks of the files under `folders`, each a path under `dist/`. */
export function blocksIn(ran: BlocksRun, folders: readonly string[]): number {
  return [...ran]
    .filter(([path]) => folders.some((folder) => path.startsWith(folder)))
    .reduce((sum, [, blocks]) => sum + blocks, 0);
}
