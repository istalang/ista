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

/** How many prices there are: more lines than a page shows, so the file is scrolled. */
const priced = 120;

/** The price the program reads, on the first line, and others after it, each `price<its line>`. */
export const prices = `const price = 40
${Array.from({ length: priced - 1 }, (_, at) => `const price${at + 2} = ${at + 2}\n`).join('')}`;

/** The library's one module, its wait on the last line but one. */
export const jobs = `from '/std/time' import * as time

live async fn work() -> Int:
  await time.delay(1h)
  2
`;
