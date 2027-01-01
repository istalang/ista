/**
 * Programs drawn at random for the properties of stepping (step-back.test.ts, and the page's
 * steps undone): every shape a step crosses, in any order. Calls that call, a loop, a block a
 * library calls, waits, and what runs beside the line that began it, each awaited at once or
 * kept for later: an asynchronous function of the same stream, a context, a job delegated.
 *
 * Each is built on the stepping tests' library (stepping.test-kit.ts), so `each` is a library's
 * call given a block of the person's. Named by the package's testing entry, as that kit is,
 * so the runtime's import, which the kit of `test/` spells, is given.
 */

import fc from 'fast-check';
import { program } from '../testing/program-build.test-kit.ts';

/** What a line of `main` does; a context is named by the line's number. */
const ofMain = {
  plain: () => ({ lines: ['  sum += 1'] }),
  nested: () => ({ lines: ['  sum += nest(sum)'] }),
  loop: () => ({ lines: ['  for one in [1, 2]:', '    sum += one'] }),
  library: () => ({ lines: ['  sum += each(sum) {', '    it + 1', '  }'] }),
  delay: () => ({ lines: ['  await time.delay(5m)'] }),
  waited: (at: number) => ({
    lines: [`  const waited${at} = await pause(sum)`, `  sum += waited${at}`],
  }),
  begun: (at: number) => ({
    lines: [`  const begun${at} = pause(${at})`],
    later: [`  const ended${at} = await begun${at}`, `  sum += ended${at}`],
  }),
  once: (at: number) => ({
    lines: [`  const now${at} = await runtime.once("now-${at}") flow(${at})`, `  sum += now${at}`],
  }),
  kept: (at: number) => ({
    lines: [`  const kept${at} = runtime.once("kept-${at}") flow(${at})`],
    later: [`  const late${at} = await kept${at}`, `  sum += late${at}`],
  }),
} satisfies Record<string, (at: number) => Lines>;

/** What a line of a context's function does. */
const ofContext = {
  plain: () => ({ lines: ['  acc += 1'] }),
  nested: () => ({ lines: ['  acc += nest(acc)'] }),
  delay: () => ({ lines: ['  await time.delay(1h)'] }),
  delegate: (at: number) => ({
    lines: [`  const done${at} = await runtime.delegate work(n)`, `  acc += done${at}`],
  }),
  later: (at: number) => ({
    lines: [`  const job${at} = runtime.delegate work(n)`],
    later: [`  const late${at} = await job${at}`, `  acc += late${at}`],
  }),
} satisfies Record<string, (at: number) => Lines>;

interface Lines {
  readonly lines: readonly string[];
  /** What it leaves for the end of its function: the wait for what it kept. */
  readonly later?: readonly string[];
}

/** The body `written` makes: each one's lines, then what each left for the end. */
const bodyOf = (written: readonly Lines[]): string[] => [
  ...written.flatMap(({ lines }) => lines),
  ...written.flatMap(({ later = [] }) => later),
];

const kindsOf = <Kind extends string>(table: Readonly<Record<Kind, unknown>>, most: number) =>
  fc.array(fc.constantFrom(...(Object.keys(table) as Kind[])), { minLength: 1, maxLength: most });

/**
 * A program whose `main` and whose contexts' one function do a few things each, in any order;
 * `runtimeImport` is the line importing the std's runtime as `runtime`, its caller's to spell.
 */
export const steppedProgramOf = (runtimeImport: string): fc.Arbitrary<string> =>
  fc
    .record({ main: kindsOf(ofMain, 5), context: kindsOf(ofContext, 4) })
    .map(({ main, context }) =>
      program(
        runtimeImport,
        "from '/std/time' import * as time",
        "from '/lib/kit/api' import each",
        'fn leaf(n: Int) -> Int:',
        '  const twice = n * 2',
        '  twice',
        'fn nest(n: Int) -> Int:',
        '  const got = leaf(n)',
        '  got + 1',
        'live async fn pause(n: Int) -> Int:',
        '  const before = nest(n)',
        '  await time.delay(1m)',
        '  before + 1',
        'live async fn work(n: Int) -> Int:',
        '  await time.delay(10m)',
        '  n + 1',
        'ista async fn flow(n: Int) -> Int:',
        '  let acc = n',
        ...bodyOf(context.map((kind, at) => ofContext[kind](at))),
        '  acc',
        'live async fn main() -> Int:',
        '  let sum = 0',
        ...bodyOf(main.map((kind, at) => ofMain[kind](at))),
        '  sum',
      ),
    );
