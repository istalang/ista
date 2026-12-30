/**
 * A project of several files that links a library, as either shell's tests open it: its program
 * waits an hour inside the library, so a line of the library stands in the call stack.
 */

/** What the library is said to be. */
export const LINKED = 'library kit 1.0.0';

export const linkedProgram = `from '/lib/kit/jobs' import work
from './prices' import price

live async fn main() -> Int: price + await work()
`;

export const prices = 'const price = 40\n';

/** The library's one module, its wait on the last line but one. */
export const jobs = `from '/std/time' import * as time

live async fn work() -> Int:
  await time.delay(1h)
  2
`;
