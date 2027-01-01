/**
 * The programs the stepping tests step (stepping.test-kit.ts runs them): those written, and those
 * drawn at random (stepped-programs.test-kit.ts) with the runtime's import as every test program
 * spells it. Apart from the kits the package's testing entry names, which are built from `src`
 * alone and so take nothing of `test/`.
 */

import { runtimeImport } from '../../../test/main-programs.test-kit.ts';
import { program } from '../testing/program-build.test-kit.ts';
import { steppedProgramOf } from './stepped-programs.test-kit.ts';

/** Nested calls of the person's, a library's call given a block of theirs, and two contexts. */
export const nested = program(
  runtimeImport,
  "from '/std/time' import * as time",
  "from '/lib/kit/api' import each",
  'fn inner(n: Int) -> Int:',
  '  const twice = n * 2',
  '  twice',
  'fn outer(n: Int) -> Int:',
  '  const got = inner(n)',
  '  got + 1',
  'ista async fn job(n: Int) -> Int:',
  '  const start = outer(n)',
  '  await time.delay(1h)',
  '  start + 1',
  'live async fn main() -> Int:',
  '  const made = outer(1)',
  '  const lib = each(made) {',
  '    it + 1',
  '  }',
  '  const a = runtime.once("a") job(lib)',
  '  const b = runtime.once("b") job(2)',
  '  const both = await a + await b',
  '  both',
);

/** A program drawn at random, every shape a step crosses in any order. */
export const steppedProgram = steppedProgramOf(runtimeImport);

/**
 * A context whose two jobs run at once, `one` ending while `other` has lines to run still; the
 * context goes on with `other`'s result, or with `awaited` in its place.
 */
export const twoJobsAwaiting = (awaited = 'await g'): string =>
  program(
    runtimeImport,
    "from '/std/time' import * as time",
    'live async fn one(n: Int) -> Int:',
    '  await time.delay(10m)',
    '  n + 1',
    'live async fn other(n: Int) -> Int:',
    '  await time.delay(1h)',
    '  await time.delay(1h)',
    '  n + 2',
    'ista async fn both() -> Int:',
    '  const f = runtime.delegate one(1)',
    '  const g = runtime.delegate other(1)',
    `  const b = ${awaited}`,
    '  const a = await f',
    '  a + b + await g',
    'live async fn main() -> Int:',
    '  await runtime.once("k") both()',
    'extern live async fn ask(question: String) -> Int',
  );
export const twoJobs = twoJobsAwaiting();
export const twoLines = { oneFirst: 4, oneLast: 5, otherSecond: 8, awaitsOther: 13 };
