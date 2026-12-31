/**
 * A paced run of a program a test compiled (`paceLive`, runtime/program.ts): the std's natives, a
 * manual clock and the tests' seed, run in process, so a test states only what it binds and
 * listens for.
 */

import type { LiveEnd } from '../../../definition/run/live-ends.ts';
import { keyedTablesOf } from '../../../definition/run/program-identity.ts';
import { stdNatives } from '../../../stdlib/natives.ts';
import { ManualClock } from '../../clock.ts';
import type { LogRecord } from '../../instance-state.ts';
import type { Shown } from '../../observer/record.ts';
import { type PacedBinding, paceLive } from '../../program.ts';
import { compiledInProcess } from '../../run/compiled/in-process.ts';
import { testSeed } from '../../runtime.test-kit.ts';

/**
 * A paced run of `program` bound as `binding` adds, with its clock, each start's end by its name
 * in the order they ended, what each gave as its record shows it, and the records its live code logged. As a `release` build it runs the
 * same code with no debug information, which is all a release leaves out of a run.
 */
export function pacedTest(
  program: Parameters<typeof keyedTablesOf>[0],
  binding: Partial<Omit<PacedBinding, 'natives' | 'clock' | 'seed'>> = {},
  release = false,
) {
  const compiled = compiledInProcess(program.definition);
  const clock = new ManualClock();
  const ends = new Map<string, LiveEnd['kind']>();
  const results = new Map<string, Shown | undefined>();
  const logged: LogRecord[] = [];
  const run = paceLive(
    keyedTablesOf(program),
    { natives: stdNatives, clock, seed: testSeed, ...binding },
    { code: release ? { instantiate: compiled.instantiate } : compiled },
    {
      ended: (start, end, returned) => {
        ends.set(start, end.kind);
        results.set(start, returned);
      },
      logged: (record) => logged.push(record),
    },
  );
  return { run, clock, ends, results, logged };
}
