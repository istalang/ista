/**
 * Step back undoes a step forward (steps-taken.ts, docs/arch/playground.md, Stepping), over real
 * runs: from every place a step leaves, that step then Step back is the place it began, its
 * context selected; and a walk of steps followed by as many steps back passes the same places
 * in reverse. Said of programs drawn at random, and of the cases a step goes far in.
 */

import { everyPathShown, ownCodeShown, type RanBy, type StepWay } from '@istalang/ista/playground';
import {
  closedAfterEach,
  program,
  steppedProgramOf,
  steppedSession,
} from '@istalang/ista/playground/testing/run';
import fc from 'fast-check';
import { afterEach, describe, expect, it } from 'vitest';
import { longTestTimeout } from '../../../../test/timeouts.ts';
import {
  forward,
  type PageStood,
  pageStepped,
  stepsBackInto,
  stepsNotUndone,
} from './steps-walked.test-kit.ts';

const testing = closedAfterEach(afterEach);

const main: RanBy = { start: 'main' };
const first: RanBy = { context: 'first' };

/** Every kind of line a step goes far over: the line each statement is on is counted from 1. */
const runtimeImport = "from '/std/runtime' import * as runtime";

const far = program(
  runtimeImport,
  "from '/std/time' import * as time",
  "from '/lib/kit/api' import each",
  'fn leaf(n: Int) -> Int:',
  '  const twice = n * 2',
  '  twice',
  'live async fn work(n: Int) -> Int:',
  '  await time.delay(10m)',
  '  n + 1',
  'ista async fn flow(n: Int) -> Int:',
  '  const one = await runtime.delegate work(n)',
  '  const later = runtime.delegate work(one)',
  '  await time.delay(1h)',
  '  one + await later',
  'live async fn main() -> Int:',
  '  const kept = runtime.once("first") flow(1)',
  '  await time.delay(5m)',
  '  const second = await runtime.once("second") flow(10)',
  '  const made = leaf(second)',
  '  const lib = each(made) {',
  '    it + 1',
  '  }',
  '  lib + await kept',
);
const lines = { once: 16, awaited: 18, call: 19, library: 20, block: 21, delegate: 11, job: 14 };

/** The run of `text` to its end, and a page over it. */
async function ran(text: string, libraries = false) {
  const tested = steppedSession(testing, text);
  await tested.startMain();
  await tested.ended();
  return { tested, page: pageStepped(tested.view, libraries ? everyPathShown : ownCodeShown) };
}

describe('a step back, after a step forward', () => {
  it.each([
    ['over an await that returns much later', main, lines.awaited, 'over'],
    ['over a delegate', first, lines.delegate, 'over'],
    ['over the await of a job another context of the run ran beside', first, lines.job, 'over'],
    ['into a new context', main, lines.once, 'into'],
    ['into a job delegated', first, lines.delegate, 'into'],
    [
      'into a block, across the library that calls it, which the filter hides',
      main,
      lines.library,
      'into',
    ],
  ] as const)('stands where the step began: %s', async (_what, of, line, way) => {
    const { tested, page } = await ran(far);
    const began = page.look(await tested.at(of, line));
    expect(began.of).toEqual(of);
    const came = await page.press(way);
    expect(came).not.toEqual(began);
    expect(page.undoes()).toBe(true);
    expect(await page.press('back')).toEqual(began);
  });

  it('stands in the callee a step out left, and then on the line that called it', async () => {
    const { tested, page } = await ran(far);
    const called = page.look(await tested.at(main, lines.call));
    const inside = await page.press('into');
    expect(await tested.lineAt(inside.place)).toBe('5');
    const out = await page.press('out');
    expect(await tested.lineAt(out.place)).toBe(`${lines.call}`);
    expect(await page.press('back')).toEqual(inside);
    expect(await page.press('back')).toEqual(called);
  });

  it('selects the context the step was taken in, out of the one it came into', async () => {
    const { tested, page } = await ran(far);
    const began = page.look(await tested.at(main, lines.once));
    const came = await page.press('into');
    // The context's first stand is the line that began it, which its block is on.
    expect(came.of).toEqual(first);
    expect(await tested.lineAt(came.place)).toBe(`${lines.once}`);
    expect(await page.press('back')).toEqual(began);
  });

  it('is of the context selected since, as every step is: no step of another is undone', async () => {
    const { tested, page } = await ran(far);
    page.look(await tested.at(main, lines.once));
    await page.press('over');
    expect(page.undoes()).toBe(true);
    tested.view.select(first);
    expect(page.undoes()).toBe(false);
  });
});

describe('a step back, from the first place of what ran', () => {
  /** The first place of `of` in a run of `far` to its end, looked at. */
  async function atFirstOf(of: RanBy) {
    const { tested, page } = await ran(far);
    const places = await tested.everyPlace();
    const began = places.find((each) => JSON.stringify(each.of) === JSON.stringify(of));
    if (began === undefined) {
      throw new Error(`No place of ${JSON.stringify(of)}.`);
    }
    page.look(began.place);
    return { tested, page };
  }

  it("leads nowhere from a run's first place, and a step back into with it", async () => {
    const { page } = await atFirstOf(main);
    expect([await page.leads('back'), await page.leads('backInto')]).toEqual([false, false]);
  });

  it("goes from a context's first place to the line that began it, in the lane that did", async () => {
    const { tested, page } = await atFirstOf(first);
    expect(await page.leads('back')).toBe(true);
    const back = await page.press('back');
    expect(back.of).toEqual(main);
    expect(await tested.lineAt(back.place)).toBe(`${lines.once}`);
  });
});

describe('a step forward of a paused run', () => {
  /** `far` paused as `main` first waits, a page over it with `main` selected. */
  async function waiting() {
    const tested = steppedSession(testing, far);
    await tested.done({ kind: 'pause' });
    await tested.startMain();
    await tested.until('main to wait', ({ moments }) =>
      moments.some((each) => each?.stream === 'start:main' && each.what.kind === 'awaited'),
    );
    tested.view.select(main);
    return { tested, page: pageStepped(tested.view, ownCodeShown) };
  }

  it('moves the run or has its button off, and is undone one step after another', async () => {
    const { tested, page } = await waiting();
    const began: PageStood[] = [];
    const most = 20;
    // biome-ignore lint/performance/noAwaitInLoops: each step is from where the last one stands.
    while ((await page.leads('over')) && began.length < most) {
      const { moments } = tested.view.get();
      const stoodAt = moments.findLast((each) => each?.stream === 'start:main')?.moment ?? -1;
      const before = page.stood();
      const after = await page.press('over');
      // Where `main` awaits its contexts, their waits pass within the one press.
      const told = tested.view.get().moments.length;
      expect(told > moments.length || JSON.stringify(after) !== JSON.stringify(before)).toBe(true);
      // At the present it began where `main` stood then.
      began.push({ place: before.place ?? { moment: stoodAt }, of: main });
    }
    expect(tested.view.get().run?.life).toBe('ended');
    expect(began.length).toBeGreaterThan(1);
    expect(began.length).toBeLessThan(most);
    const back: PageStood[] = [];
    for (const _ of began) {
      expect(page.undoes()).toBe(true);
      // biome-ignore lint/performance/noAwaitInLoops: each step back is from where the last one stands.
      back.push(await page.press('back'));
    }
    expect(back).toEqual(began.toReversed());
  });
});

describe('a step back, over any run', () => {
  /** The places a walk of `ways` from the place numbered `from` left, and where it stood at last. */
  async function walked(page: ReturnType<typeof pageStepped>, ways: readonly StepWay[]) {
    const left: PageStood[] = [];
    for (const way of ways) {
      const before = page.stood();
      // biome-ignore lint/performance/noAwaitInLoops: each step is from where the last one stands.
      const after = await page.press(way);
      if (JSON.stringify(after) !== JSON.stringify(before)) {
        left.push(before);
      }
    }
    return left;
  }

  it('passes the places a walk of steps left, in reverse', {
    timeout: longTestTimeout,
  }, async () => {
    await fc.assert(
      fc.asyncProperty(
        steppedProgramOf(runtimeImport),
        fc.boolean(),
        fc.nat(),
        fc.array(fc.constantFrom(...forward), { minLength: 1, maxLength: 8 }),
        async (text, libraries, from, ways) => {
          const { tested, page } = await ran(text, libraries);
          const places = await tested.everyPlace(libraries);
          page.look(places[from % places.length]?.place ?? { moment: 0 });
          const left = await walked(page, ways);
          const back: PageStood[] = [];
          for (const _ of left) {
            expect(page.undoes()).toBe(true);
            // biome-ignore lint/performance/noAwaitInLoops: each step back is from where the last one stands.
            back.push(await page.press('back'));
          }
          expect(back).toEqual(left.toReversed());
          tested.close();
        },
      ),
      { numRuns: 40 },
    );
  });

  it('comes back from every place a step leaves, whichever step', {
    timeout: longTestTimeout,
  }, async () => {
    const { tested, page } = await ran(far);
    const places = (await tested.everyPlace()).map(({ place }) => place);
    expect(await stepsNotUndone(page, places)).toEqual([]);
  });
});

describe('a step back into, over a real run', () => {
  it('stands inside what returned, from where a step out or over comes back, or in the lane that returned', {
    timeout: longTestTimeout,
  }, async () => {
    const { tested, page } = await ran(far);
    const places = (await tested.everyPlace()).map(({ place }) => place);
    const { inside, lanes, missed } = await stepsBackInto(page, places);
    expect(missed).toEqual([]);
    // The calls, the block and the jobs of the program returned somewhere, and its two contexts.
    expect(inside).toBeGreaterThan(0);
    expect(lanes).toBeGreaterThan(0);
  });
});
