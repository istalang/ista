/**
 * The programs the stepping tests step (stepping.test-kit.ts runs them): one written, and those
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
