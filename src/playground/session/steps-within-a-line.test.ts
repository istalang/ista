/**
 * Stepping within a line (docs/arch/playground.md, Stepping), through a session: a step is a
 * statement or a call written in it, said here by the words it stands on. A call is passed at
 * once with the block handed to it, and is entered by a step into: its own code where the paths
 * shown show it, else the block's.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { siteStoodOn } from '../history/steps/stood-on.ts';
import { ownCodeShown } from '../protocol/seen/paths-shown.ts';
import { program } from '../testing/program-build.test-kit.ts';
import { closedAfterEach } from './record/statement-record.test-kit.ts';
import { main, session, times } from './stepping.test-kit.ts';

const testing = closedAfterEach(afterEach);

const written = program(
  'fn bar(n: Int) -> Int:',
  '  n + 1',
  'fn baz(n: Int) -> Int: n * 2',
  'fn foo(a: Int, b: Int) -> Int: a + b',
  'fn parse(s: String) -> Result<Int, String>:',
  '  Ok(s.length())',
  'live async fn main() -> Int:',
  '  const x = foo(bar(1), baz(2))',
  '  const ys = [1, 2, 3].map { it + x }.filter { it > 2 }',
  '  const a = 1; const b = a + 2',
  '  const v = try {',
  '    const s = "abc"',
  '    parse(s)',
  '  } catch fn(e): 0',
  '  x + b + v',
);
const attempt = 'try {⏎const s = "abc"⏎parse(s)⏎} catch fn(e): 0';
const ofAttempts = /^\/std\/_attempts:/u;

/** The program run to its end. */
async function ran() {
  const tested = session(testing, written);
  await tested.startMain();
  await tested.ended();
  return tested;
}

describe('a step over, within a line', () => {
  it('stops at each call a line wrote, in the order they run, then at the next statement', async () => {
    const { wordsWalked } = await ran();
    expect(await wordsWalked(times(8, 'over'), main, undefined)).toEqual([
      'bar(1)',
      'baz(2)',
      'foo(bar(1), baz(2))',
      // A chain's calls one by one, each by its name and arguments, the block handed to it passed
      // with it however many items it ran for.
      'map { it + x }',
      'filter { it > 2 }',
      // Two statements of one line, and an operator, which is no step of its own.
      'const a = 1',
      'const b = a + 2',
      attempt,
    ]);
  });
});

describe('a statement that wrote no call', () => {
  it('stands on its first line alone, its block being other statements', async () => {
    const tested = session(
      testing,
      program('live async fn main() -> Int:', '  let n = 1', '  if n > 0:', '    n += 1', '  n'),
    );
    await tested.startMain();
    await tested.ended();
    expect(await tested.wordsWalked(times(3, 'over'), main, undefined)).toEqual([
      'let n = 1',
      'if n > 0:',
      'n += 1',
    ]);
  });
});

describe('a call stood on', () => {
  it('is marked from its name to its last word, its block with it and not what it is called on', async () => {
    const { standAt, atWords } = await ran();
    // A chain's call without what it is called on, its block with it.
    expect((await standAt(await atWords(main, 'filter { it > 2 }')))?.words).toEqual({
      from: { line: 9, column: 39 },
      to: { line: 9, column: 56 },
    });
  });

  it('stands in the frame that wrote it, the function it calls not begun', async () => {
    const { atWords, view, done } = await ran();
    const place = await atWords(main, 'baz(2)');
    const { stream } = view.get().moments[place.moment] ?? { stream: '' };
    const step = place.step ?? -1;
    const { steps } = await done({ kind: 'steps', stream, from: step, to: step });
    expect(steps[0]).toMatchObject({ kind: 'call', function: '/pkg/main.baz' });
  });
});

describe('a step into, within a line', () => {
  it('enters the function a call calls, and comes back to the next call of the line', async () => {
    const { wordsWalked } = await ran();
    expect(await wordsWalked(times(6, 'into'), main, undefined)).toEqual([
      'bar(1)',
      'n + 1',
      'baz(2)',
      'n * 2',
      'foo(bar(1), baz(2))',
      'a + b',
    ]);
  });

  it("enters the block a call runs, where the call's own code is not shown", async () => {
    const { wordsWalked, atWords } = await ran();
    const mapped = await atWords(main, 'map { it + x }');
    expect(await wordsWalked(times(4, 'into'), main, mapped)).toEqual([
      'it + x',
      'it + x',
      'it + x',
      'filter { it > 2 }',
    ]);
  });
});

describe('`try { … }` over several lines, a call with the block handed to it', () => {
  it('is marked whole, every line of its block', async () => {
    const { standAt, atWords } = await ran();
    expect((await standAt(await atWords(main, attempt)))?.words).toEqual({
      from: { line: 11, column: 13 },
      to: { line: 14, column: 19 },
    });
  });

  it('is passed at once by a step over, and come back to by a step back', async () => {
    const { wordsWalked, lineAt, step, atWords } = await ran();
    const { place } = await step('over', main, await atWords(main, attempt));
    expect(await lineAt(place)).toBe('15.');
    expect(await wordsWalked(['back'], main, place)).toEqual([attempt]);
  });

  it("is entered at its block's first step by a step into, `/std` hidden", async () => {
    const { wordsWalked, atWords } = await ran();
    expect(await wordsWalked(times(2, 'into'), main, await atWords(main, attempt))).toEqual([
      'const s = "abc"',
      'parse(s)',
    ]);
  });

  it("is entered at `try`'s own code first by a step into, `/std` shown", async () => {
    const { wordsWalked, atWords } = await ran();
    const [first] = await wordsWalked(['into'], main, await atWords(main, attempt), true);
    expect(first).toMatch(ofAttempts);
  });
});

describe('a step out and a step back, within a line', () => {
  it('goes out of a function to the call that called it, returned, the next of its line after it', async () => {
    const { wordsWalked, atWords } = await ran();
    expect(await wordsWalked(['out', 'over'], main, await atWords(main, 'n + 1'))).toEqual([
      'bar(1)',
      'baz(2)',
    ]);
    // Out of a block, to the call it was handed to.
    expect(await wordsWalked(['out', 'over'], main, await atWords(main, 'it + x'))).toEqual([
      'map { it + x }',
      'filter { it > 2 }',
    ]);
  });

  it('goes back over the calls of a line, last first', async () => {
    const { wordsWalked, atWords } = await ran();
    const from = await atWords(main, 'const a = 1');
    expect(await wordsWalked(times(5, 'back'), main, from)).toEqual([
      'filter { it > 2 }',
      'map { it + x }',
      'foo(bar(1), baz(2))',
      'baz(2)',
      'bar(1)',
    ]);
  });
});

/** A chain on a name, a call of a function a field holds, a wait, and two calls an operator joins. */
const waiting = program(
  "from '/std/time' import * as time",
  'struct Maker { run: fn(Int) -> Int }',
  'fn bar(n: Int) -> Int: n + 1',
  'fn made(n: Int) -> Maker: Maker{run: fn x: x + n}',
  'live async fn main() -> Int:',
  '  const xs = [1, 2]',
  '  const n = xs.map { it + 1 }.length()',
  '  const m = made(1).run(2)',
  '  await time.delay(1h)',
  '  bar(1) + bar(2) + n + m',
);

describe('what a call is called on', () => {
  it('is read with the call where it is a name, and is a step of its own where it is a call', async () => {
    const tested = session(testing, waiting);
    await tested.startMain();
    await tested.ended();
    expect(await tested.wordsWalked(times(8, 'over'), main, undefined)).toEqual([
      'const xs = [1, 2]',
      'xs.map { it + 1 }',
      'length()',
      // A function a field holds, called on what another call gave: two steps, as a method's.
      'made(1)',
      'run(2)',
      'time.delay(1h)',
      'bar(1)',
      'bar(2)',
    ]);
  });
});

describe('a stop, as the session tells it', () => {
  it('says the words it stands on: a wait its call, an end the last call made', async () => {
    const tested = session(testing, waiting);
    await tested.startMain();
    const { moments } = await tested.ended();
    const own = moments.filter((moment) => moment.stream === 'start:main');
    const awaited = own.find(({ what }) => what.kind === 'awaited');
    expect(tested.wordsOf(awaited?.site)).toBe('time.delay(1h)');
    expect(tested.wordsOf(own.at(-1)?.site)).toBe('bar(2)');
  });

  it.each([
    ['that never waits', written],
    ['that waits and is answered', waiting],
  ])(
    'says of each the words its record gives the stand it stopped on, in a run %s',
    async (_, text) => {
      const tested = session(testing, text);
      await tested.startMain();
      const { moments } = await tested.ended();
      const said = moments.filter(({ site }) => site !== undefined);
      expect(said.length).toBeGreaterThan(0);
      const stood = await Promise.all(
        said.map(async ({ moment }) => (await tested.standAt({ moment }))?.words),
      );
      expect(said.map(({ site }) => site?.words)).toEqual(stood);
    },
  );
});

/** A statement whose calls are written on the lines after the one it begins on, and a wait among them. */
const spread = program(
  "from '/std/time' import * as time",
  'fn bar(n: Int) -> Int:',
  '  n + 1',
  'fn add(a: Int, b: Int) -> Int: a + b',
  'live async fn main() -> Int:',
  '  const sum = add(',
  '    bar(1),',
  '    bar(2),',
  '  )',
  '  await time.delay(',
  '    1h,',
  '  )',
  '  sum',
);

describe('the line a place says', () => {
  it('is the line its words begin on, in its stack, the bar and its moment as in the editor', async () => {
    const tested = session(testing, spread);
    await tested.startMain();
    const { moments } = await tested.ended();
    const { step, standAt, done } = tested;
    /** The lines said of `place`: where its words begin, by the frame stood in there, and by the bar. */
    const linesAt = async (stood: { moment: number; step?: number } | undefined) => {
      const stream = 'start:main';
      const at = stood?.step ?? moments[stood?.moment ?? -1]?.step ?? -1;
      const { stack } = await done({ kind: 'variables', paths: ownCodeShown, stream, at });
      const frame = stack.find(({ site }) => site?.module === '/pkg/main');
      // What the timeline's bar says of a step looked at is read off its steps (`siteStoodOn`).
      const { steps } = await done({ kind: 'steps', stream, from: 0, to: at });
      return [
        (await standAt(stood))?.words?.from.line,
        frame?.site?.line,
        siteStoodOn(steps)?.line,
      ];
    };
    let { place } = await step('over', main, undefined);
    const said: (number | undefined)[][] = [];
    for (const _ of times(4, 'over')) {
      // biome-ignore lint/performance/noAwaitInLoops: each step is from where the last one stands.
      said.push(await linesAt(place));
      ({ place } = await step('over', main, place));
    }
    // `bar(1)`, `bar(2)`, `add(`, then the wait, whose call begins on the line of its statement.
    expect(said).toEqual([
      [7, 7, 7],
      [8, 8, 8],
      [6, 6, 6],
      [10, 10, 10],
    ]);
    const awaited = moments.find(({ what }) => what.kind === 'awaited');
    expect(awaited?.site?.line).toBe(awaited?.site?.words?.from.line);
  });
});
