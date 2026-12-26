/**
 * A checker made apart from the one a program keeps (wiring/program/program-checking.ts), for tests
 * comparing two checkers of one program or handing one the entries of another. A kit of its own,
 * since the kits that load programs (../compile.test-kit.ts) are used by those needing this one.
 */

import { evaluatorOn } from '../compile.ts';
import type { Program } from '../program/program.ts';
import { type CheckerOptions, ProgramChecker } from './wiring/program/program-checker.ts';

/**
 * A checker of `program` made apart from `checkerOf`'s, which keeps the first checker of each
 * program: tests compare two of them, each asked its own way. With `options`, it takes over the
 * entries of a previous one, and tells `observe` what it computes itself.
 */
export function checkedApart(
  program: Program,
  options?: Omit<CheckerOptions, 'evaluatorOf'>,
): ProgramChecker {
  return new ProgramChecker(program, { ...options, evaluatorOf: evaluatorOn(program.sideRunner) });
}
