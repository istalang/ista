/**
 * The places of what ran (../history/places.ts), through a session: every place a step can stand
 * on is one, whatever was stepped from, so the timeline's line can be moved to each.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { ranOf } from '../protocol/ran-by.ts';
import { everyPathShown, ownCodeShown } from '../protocol/seen/paths-shown.ts';
import type { Place } from '../protocol/seen/place.ts';
import { program } from '../testing/program-build.test-kit.ts';
import { closedAfterEach } from './record/statement-record.test-kit.ts';
import { a, main, session } from './stepping.test-kit.ts';
import { nested } from './stepping-programs.test-kit.ts';

const testing = closedAfterEach(afterEach);

const named = ({ moment, step }: Place): string => `${moment}:${step ?? ''}`;

/** A loop of one line and of two, a block called for each item, and calls that call. */
const looping = program(
  "from '/lib/kit/api' import each",
  'fn odd(n: Int) -> Bool:',
  '  n % 2 == 1',
  'fn sum(all: Array<Int>) -> Int:',
  '  let total = 0',
  '  for one in all:',
  '    total += one',
  '  total',
  'live async fn main() -> Int:',
  '  const odds = [1, 2, 3].filter { odd(it) }',
  '  const doubled = [1, 2].map(fn n: each(n) { it * 2 })',
  '  sum(odds) + sum(doubled)',
);

/** The run of `text` to its end. */
async function ran(text?: string) {
  const tested = session(testing, text ?? nested);
  await tested.startMain();
  await tested.ended();
  return tested;
}

/** Every place come to by stepping over, into and out from each, from before the first line on. */
async function stepped({ step, view }: ReturnType<typeof session>, libraries: boolean) {
  const reached = new Map<string, Place>();
  for (const stream of new Set(view.get().moments.map((moment) => moment.stream))) {
    const from: (Place | undefined)[] = [undefined];
    while (from.length > 0) {
      const at = from.pop();
      for (const way of ['over', 'into', 'out'] as const) {
        // biome-ignore lint/performance/noAwaitInLoops: each is stepped from a place come to before.
        const { place } = await step(way, ranOf(stream), at, libraries);
        if (place !== undefined && !reached.has(named(place))) {
          reached.set(named(place), place);
          from.push(place);
        }
      }
    }
  }
  return [...reached.keys()];
}

describe('the places of what ran', () => {
  it.each([
    ['calls, a library and two contexts', undefined],
    ['loops and blocks', looping],
  ])('hold every place a step stands on: %s', async (_what, text) => {
    const tested = await ran(text);
    for (const libraries of [false, true]) {
      // biome-ignore lint/performance/noAwaitInLoops: one run is read both ways, one after the other.
      const { stretches } = await tested.done({
        kind: 'places',
        after: -1,
        paths: libraries ? everyPathShown : ownCodeShown,
      });
      const places = stretches.flatMap((stretch) => stretch.places).map(named);
      const reached = await stepped(tested, libraries);
      expect(reached.length).toBeGreaterThan(libraries ? 20 : 15);
      expect(reached.filter((place) => !places.includes(place))).toEqual([]);
      expect(new Set(places).size).toBe(places.length);
    }
  });

  it('are in the order they ran, a call’s return among them, a library’s lines only where asked', async () => {
    const { done, lineAt, view } = await ran();
    const linesOf = async (libraries: boolean, stream: string) => {
      const { stretches } = await done({
        kind: 'places',
        after: -1,
        paths: libraries ? everyPathShown : ownCodeShown,
      });
      const places = stretches
        .filter(({ moment }) => view.get().moments[moment]?.stream === stream)
        .flatMap((stretch) => stretch.places);
      return Promise.all(places.map(lineAt));
    };
    const start = 'start' in main ? `start:${main.start}` : '';
    const own = await linesOf(false, start);
    // Line 15 calls `outer`, which calls `inner`: each is come back to as its call returns.
    expect(own.slice(0, 7)).toEqual(['15', '8', '5', '6', '8', '9', '15']);
    expect(own.at(-1)).toBe('22.');
    expect(own.some((line) => line.startsWith('kit'))).toBe(false);
    const all = await linesOf(true, start);
    expect(all.filter((line) => line.startsWith('kit'))).not.toEqual([]);
    expect(await linesOf(false, 'context' in a ? `context:${a.context}` : '')).toContain('12.');
  });

  it('are given of the stretches gone on after a moment alone', async () => {
    const { done, view } = await ran();
    const all = await done({ kind: 'places', after: -1, paths: ownCodeShown });
    const last = view.get().moments.length - 1;
    expect((await done({ kind: 'places', after: last, paths: ownCodeShown })).stretches).toEqual(
      [],
    );
    const some = await done({ kind: 'places', after: last - 1, paths: ownCodeShown });
    expect(some.stretches).toEqual(all.stretches.slice(-1));
  });
});
