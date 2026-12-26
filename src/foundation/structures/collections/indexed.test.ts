/**
 * A list read through its index answers as a search from its front does, for a key it holds, one
 * it doesn't, a key several items share and items with no key at all.
 */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { indexedBy } from './indexed.ts';

interface Item {
  readonly key: number | undefined;
  readonly value: number;
}

const items = fc.array(
  fc.record({
    key: fc.option(fc.integer({ min: 0, max: 4 }), { nil: undefined }),
    value: fc.nat(),
  }),
);

describe('indexedBy', () => {
  it('finds for each key the item, and the place, a search from the front finds', () => {
    fc.assert(
      fc.property(items, fc.integer({ min: 0, max: 5 }), (list, key) => {
        const byKey = indexedBy<Item, number>((item) => item.key);
        const index = list.findIndex((item) => item.key === key);
        expect(byKey(list).get(key)).toEqual(index < 0 ? undefined : { item: list[index], index });
      }),
    );
  });

  it('indexes a list once, however often it is read', () => {
    let read = 0;
    const byKey = indexedBy<Item, number>((item) => {
      read += 1;
      return item.key;
    });
    const list: readonly Item[] = [
      { key: 1, value: 1 },
      { key: 2, value: 2 },
    ];
    byKey(list);
    byKey(list);
    expect(read).toBe(list.length);
  });
});
