/**
 * Stepping as a debugger does (docs/arch/playground.md, Stepping) over what already ran, through a
 * session: where each way of stepping stands.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { statementsOf } from '../history/steps/stands.ts';
import { ranOf, streamOf } from '../protocol/ran-by.ts';
import {
  everyPathShown,
  ownCodeShown,
  type PathsShown,
  withPath,
} from '../protocol/seen/paths-shown.ts';
import { program } from '../testing/program-build.test-kit.ts';
import { closedAfterEach } from './record/statement-record.test-kit.ts';
import { a, main, session, times } from './stepping.test-kit.ts';

const testing = closedAfterEach(afterEach);
const ofContext = /^context:/u;
const line19Or20 = /^(?:19|20)\.?$/u;

/** The program run to its end, whatever a step finds already ran. */
async function ran() {
  const tested = session(testing);
  await tested.startMain();
  await tested.ended();
  return tested;
}

describe('stepping over what already ran', () => {
  it('goes over a line, what it calls run whole, to the end of its context', async () => {
    const { walked } = await ran();
    expect(await walked(times(6, 'over'), main, undefined)).toEqual([
      '15',
      '16',
      '19',
      '20',
      // Awaited on, with nothing run between: it is where `main` stopped.
      '21.',
      '22.',
    ]);
  });

  it('goes into the function a line calls, and the next, and over where there is none', async () => {
    const { walked } = await ran();
    expect(await walked(times(7, 'into'), main, undefined)).toEqual([
      '15',
      '8',
      '5',
      '6',
      '9',
      '16',
      '17',
    ]);
  });

  it('goes into a library’s lines only where asked, a block it calls either way', async () => {
    const { at, walked } = await ran();
    const call = await at(main, 16);
    expect(await walked(times(2, 'into'), main, call)).toEqual(['17', '19']);
    expect(await walked(times(4, 'into'), main, call, true)).toEqual([
      'kit 2',
      '17',
      'kit 3',
      '19',
    ]);
  });

  it('goes out to the line that made the call, its work done, and on from there', async () => {
    const { at, walked } = await ran();
    const deep = await at(main, 5);
    expect(await walked(['out', 'out', 'over'], main, deep)).toEqual(['8', '15', '16']);
    // A block a library called is left for the person's own line, never the library's.
    expect(await walked(['out', 'over'], main, await at(main, 17))).toEqual(['16', '19']);
  });

  it('goes from a library’s frame not shown to the next line shown by every way, and back to the one before', async () => {
    const { at, walked } = await ran();
    const inside = await at(main, 2, true);
    for (const way of ['over', 'into', 'out'] as const) {
      // biome-ignore lint/performance/noAwaitInLoops: each walk reads the one run.
      expect(await walked([way], main, inside), way).toEqual(['17']);
    }
    expect(await walked(['back'], main, inside)).toEqual(['16']);
  });

  it('goes back a line at a time, entering no call, to its context’s first', async () => {
    const { at, walked, step } = await ran();
    const last = await at(main, 22);
    expect(await walked(times(5, 'back'), main, last)).toEqual(['21.', '20', '19', '16', '15']);
    // From inside a call, back past its first line is the line that made it.
    expect(await walked(times(2, 'back'), main, await at(main, 6))).toEqual(['5', '8']);
    await expect(step('back', main, await at(main, 15))).rejects.toThrow('the first line it ran');
  });

  it('goes over a wait as over any line, what other contexts did meanwhile passed', async () => {
    const { at, walked } = await ran();
    expect(await walked(['over', 'over'], a, await at(a, 11))).toEqual(['12.', '13.']);
  });

  it('goes on from the line that began a context into its function, line by line', async () => {
    const { walked } = await ran();
    const lines = await walked(times(4, 'over'), a, undefined);
    expect(lines).toEqual(['19', '11', '12.', '13.']);
  });

  it('goes to the next line another context runs, and to the next after it', async () => {
    const { at, step, lineAt, view } = await ran();
    const from = await at(main, 20);
    const first = await step('context', main, from);
    const { stream } = view.get().moments[first.place?.moment ?? -1] ?? { stream: '' };
    expect(stream).toMatch(ofContext);
    expect(await lineAt(first.place)).toMatch(line19Or20);
    const next = await step('context', ranOf(stream), first.place);
    expect(view.get().moments[next.place?.moment ?? -1]?.stream).not.toBe(stream);
  });

  it('stands at the last of what is over, and says nothing is left', async () => {
    const { step, lineAt, at } = await ran();
    const { place } = await step('over', main, await at(main, 22));
    expect(await lineAt(place)).toBe('22.');
    expect(await step('over', main, place)).toEqual({ place, short: 'nothing' });
  });
});

it('steps out past a function that handed on what it called, to the line that waits', async () => {
  const handing = program(
    "from '/std/time' import * as time",
    'live async fn slow(n: Int) -> Int:',
    '  await time.delay(1h)',
    '  n + 1',
    'live fn handed(n: Int) -> Future<Int, Live>:',
    '  slow(n)',
    'live async fn main() -> Int:',
    '  const got = await handed(1)',
    '  got',
  );
  const { walked, at, startMain, ended } = session(testing, handing);
  await startMain();
  await ended();
  // Over runs what it hands on whole, as any call: `main` waits for it.
  expect(await walked(['over'], main, await at(main, 6))).toEqual(['9.']);
  // Alike before the wait, `handed` on the stack still, and after it, `main` on it no more.
  expect(await walked(['out', 'over'], main, await at(main, 3))).toEqual(['8', '9.']);
  expect(await walked(['out', 'over'], main, await at(main, 4))).toEqual(['8', '9.']);
});

/** A call of the std's given a block, an operator of its types, and a wait. */
const onStd = program(
  "from '/std/time' import * as time",
  'live async fn main() -> Int:',
  '  const doubled = [1].map { it * 2 }',
  '  const wait = 1s + 1s',
  '  await time.delay(wait)',
  '  doubled[0]',
);

describe('stepping through the std', () => {
  it('goes into its functions only where libraries are stepped into, as into any library’s', async () => {
    const tested = session(testing, onStd);
    await tested.startMain();
    await tested.ended();
    const { walked, done } = tested;
    expect(await walked(times(5, 'into'), main, undefined)).toEqual(['3', '3', '4', '5.', '6.']);
    const [call, inside] = await walked(times(2, 'into'), main, undefined, true);
    expect([call, inside?.startsWith('kit ')]).toEqual(['3', true]);
    // With them passed no place is of its lines: a drag comes to the program's own alone.
    const placesIn = async (libraries: boolean) =>
      (
        await done({ kind: 'places', after: -1, paths: libraries ? everyPathShown : ownCodeShown })
      ).stretches.flatMap(({ places }) => places).length;
    expect(await placesIn(false)).toBeLessThan(8);
    expect(await placesIn(true)).toBeGreaterThan(20);
  });

  it('goes by each path alone: a module shown beside others hidden has its lines stood on, and no other’s', async () => {
    const tested = session(testing, onStd);
    await tested.startMain();
    await tested.ended();
    const stream = streamOf(main);
    const { steps } = await tested.done({ kind: 'steps', stream, from: 0, to: 10_000 });
    const moduleAt = new Map(statementsOf(steps).map(({ step, site }) => [step, site.module]));
    const modulesIn = async (paths: PathsShown) => {
      const { stretches } = await tested.done({ kind: 'places', after: -1, paths });
      const stood = stretches.flatMap(({ places }) => places.map(({ step }) => step));
      return new Set(stood.flatMap((step) => moduleAt.get(step ?? -1) ?? []));
    };
    const all = await modulesIn(everyPathShown);
    const [other] = [...all].filter(
      (module) => module.startsWith('/std/') && module !== '/std/time',
    );
    if (other === undefined) {
      throw new Error('The program ran one module of the std alone');
    }
    expect(await modulesIn(withPath(ownCodeShown, '/std/time', true))).toEqual(
      new Set(['/pkg/main', '/std/time']),
    );
    const butOne = await modulesIn(withPath(everyPathShown, other, false));
    expect([butOne.has(other), butOne.size]).toEqual([false, all.size - 1]);
  });
});
