import fc from 'fast-check';
import { expect, it } from 'vitest';
import { LastKept, withLast } from './last-kept.ts';

it('keeps the last given of either form, in order, telling each it drops', () => {
  fc.assert(
    fc.property(fc.array(fc.integer()), fc.integer({ min: 1, max: 5 }), (given, most) => {
      const kept = new LastKept<number, number>(most);
      let list: readonly number[] = [];
      const dropped = given.flatMap((item, at) => {
        list = withLast(list, item, most);
        return kept.keep(at, item)?.[1] ?? [];
      });
      expect([...kept.values()]).toEqual(given.slice(-most));
      expect(list).toEqual(given.slice(-most));
      expect(dropped).toEqual(given.slice(0, Math.max(0, given.length - most)));
    }),
  );
});

it('replaces a thing given again in its place, dropping none for it', () => {
  fc.assert(
    fc.property(fc.array(fc.tuple(fc.integer({ min: 0, max: 3 }), fc.integer())), (given) => {
      const kept = new LastKept<number, number>(4);
      const all = new Map<number, number>();
      for (const [key, item] of given) {
        expect(kept.keep(key, item)).toBeUndefined();
        all.set(key, item);
      }
      expect([...kept.entries()]).toEqual([...all]);
    }),
  );
});

it('keeps every one of a list with no bound', () => {
  expect(withLast([1, 2], 3, Number.POSITIVE_INFINITY)).toEqual([1, 2, 3]);
});
