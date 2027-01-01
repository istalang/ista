/**
 * A step into what its stand begins (docs/arch/playground.md, Stepping), through a session: a
 * context or a job whose future the stand holds is entered at its first stand, however many
 * lines of the one stepping ran before it began, for what already ran and for a run let go on.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { runtimeImport } from '../../../test/main-programs.test-kit.ts';
import type { RanBy } from '../protocol/ran-by.ts';
import type { Place } from '../protocol/seen/place.ts';
import { program } from '../testing/program-build.test-kit.ts';
import { hitOf, stopAt } from './breakpoints/breakpoints.test-kit.ts';
import { closedAfterEach } from './record/statement-record.test-kit.ts';
import { main, session } from './stepping.test-kit.ts';

const testing = closedAfterEach(afterEach);

/** Contexts kept for later, one a turn of a loop, and awaited lines after. */
const keptForLater = program(
  runtimeImport,
  "from '/std/time' import * as time",
  'ista async fn job(n: Int) -> Int:',
  '  const more = n + 1',
  '  await time.delay(1h)',
  '  more',
  'live async fn main() -> Int:',
  '  const first = runtime.once("first") job(1)',
  '  let turns: Array<Future<Int, Live>> = []',
  '  for n in [2, 3]:',
  '    turns.push(runtime.once(`turn-${n}`) job(n))',
  '  const between = 0',
  '  let total = await first + between',
  '  for turn in turns:',
  '    total += await turn',
  '  total',
);
const lines = { first: 8, turn: 11, between: 12 };

/** A context that delegates a job it awaits lines after. */
const delegatedForLater = program(
  runtimeImport,
  'live async fn noted(n: Int) -> Int:',
  '  const more = n + 1',
  '  more',
  'ista async fn order() -> Int:',
  '  const later = runtime.delegate noted(1)',
  '  const between = 2',
  '  const got = await later',
  '  got + between',
  'live async fn main() -> Int:',
  '  await runtime.once("k") order()',
);
const order: RanBy = { context: 'k' };

async function ran(text: string) {
  const tested = session(testing, text);
  await tested.startMain();
  await tested.ended();
  const streamAt = (place: Place | undefined) =>
    tested.view.get().moments[place?.moment ?? -1]?.stream;
  return { ...tested, streamAt };
}

describe('a step into what its stand begins', () => {
  it('enters a context kept for later at its first stand, whatever its maker ran before it began', async () => {
    const { step, at, streamAt, wordsOf, standAt, walked } = await ran(keptForLater);
    const from = await at(main, lines.first);
    const { place } = await step('into', main, from);
    expect(streamAt(place)).toBe('context:first');
    expect(wordsOf(await standAt(place))).toBe('job(1)');
    // The page selects the context come to, and steps on in it.
    expect(await walked(['into', 'over'], { context: 'first' }, place)).toEqual(['4', '5.']);
    // Over stays with the one stepping.
    expect(streamAt((await step('over', main, from)).place)).toBe('start:main');
  });

  it("enters each turn of a loop's own context", async () => {
    const { step, done, streamAt } = await ran(keptForLater);
    const { steps } = await done({ kind: 'steps', stream: 'start:main', from: 0, to: 9999 });
    const turns = steps.filter(
      (each) => each.kind === 'statement' && each.frame === 0 && each.site?.line === lines.turn,
    );
    expect(turns).toHaveLength(2);
    const entered: (string | undefined)[] = [];
    for (const turn of turns) {
      // biome-ignore lint/performance/noAwaitInLoops: each turn is stepped into, one after the other.
      const { place } = await step('into', main, { moment: 1, step: turn.step });
      entered.push(streamAt(place));
    }
    expect(entered).toEqual(['context:turn-2', 'context:turn-3']);
  });

  it('enters a job delegated for later, from its `delegate` and from the `await` it has yet to begin by', async () => {
    const { step, at, streamAt, walked } = await ran(delegatedForLater);
    const delegate = await at(order, 6);
    expect(streamAt((await step('into', order, delegate)).place)).toBe('job:0:0:k');
    expect(streamAt((await step('into', order, await at(order, 8))).place)).toBe('job:0:0:k');
    expect(await walked(['over', 'over'], order, delegate)).toEqual(['7', '8.']);
  });

  it('lets the run go on until what its stand begins has begun, past lines of its own', async () => {
    const tested = session(testing, keptForLater);
    await stopAt(tested, [lines.first]);
    await tested.startMain();
    const from = await hitOf(tested, () => true);
    const stepped = await tested.step('into', main, from);
    expect(stepped.short).toBeUndefined();
    const { moments, run } = tested.view.get();
    expect(moments[stepped.place?.moment ?? -1]?.stream).toBe('context:first');
    expect(run).toMatchObject({ life: 'live', paused: true });
  });
});
