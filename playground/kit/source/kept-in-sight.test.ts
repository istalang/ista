/** When a line gone to is brought back into sight, as its box takes another size. */

import { expect, it } from 'vitest';
import { keptInSight } from './kept-in-sight.ts';

/** A box of `heights`, one after another, its line at `top`; how often it was brought back. */
function revealed(top: number | undefined, [first = 0, ...heights]: readonly number[]): number {
  let height = first;
  let times = 0;
  const sized = keptInSight({
    height: () => height,
    line: () => (top === undefined ? undefined : { top, bottom: top + 20 }),
    reveal: () => {
      times += 1;
    },
  });
  for (const each of heights) {
    height = each;
    sized();
  }
  return times;
}

it('is brought back where the box no longer reaches it, and not where it still does', () => {
  expect(revealed(200, [400, 210])).toBe(1);
  expect(revealed(200, [400, 300])).toBe(0);
});

it('is left where it was scrolled away from, above or below', () => {
  expect(revealed(-30, [400, 100])).toBe(0);
  expect(revealed(500, [400, 100])).toBe(0);
  expect(revealed(undefined, [400, 100])).toBe(0);
});

it('is still in sight through the box being hidden, and brought back once it is shown smaller', () => {
  expect(revealed(200, [400, 0, 100])).toBe(1);
});
