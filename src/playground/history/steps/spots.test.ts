/**
 * How the places two steps stand at relate (spots.ts): the same spot, what a call's words hold,
 * and the lines a wait may be on.
 */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { at, stretch } from './sites.test-kit.ts';
import { isOnLinesOf, isSameSpot, isWithinWordsOf } from './spots.ts';

const first: readonly [number, number] = [1, 1];
const point = fc.tuple(fc.integer({ min: 1, max: 6 }), fc.integer({ min: 1, max: 12 }));
/** A site standing on words, which end after they begin. */
const standing = fc.tuple(point, point, point).map(([site, one, other]) => {
  const [from, to] = [one, other].toSorted((a, b) => a[0] - b[0] || a[1] - b[1]);
  return { ...at(site[0], site[1]), words: stretch(from ?? one, to ?? other) };
});

describe('the same spot', () => {
  it('is the same words of the same module, wherever their statements begin', () => {
    fc.assert(
      fc.property(standing, standing, (one, other) => {
        expect(isSameSpot(one, one)).toBe(true);
        expect(isSameSpot(one, other)).toBe(isSameSpot(other, one));
        expect(isSameSpot(one, { ...other, module: '/pkg/other' })).toBe(false);
        expect(isSameSpot(one, undefined)).toBe(false);
        expect(isSameSpot(one, { ...other, words: one.words })).toBe(true);
      }),
    );
  });

  it('tells two calls of one line apart, and two statements of it', () => {
    const [bar, baz] = [stretch([8, 17], [8, 23]), stretch([8, 25], [8, 31])];
    expect(isSameSpot(at(8, 3, bar), at(8, 3, baz))).toBe(false);
    expect(isSameSpot(at(8, 3, bar), at(8, 3, bar))).toBe(true);
    // A step that says no words stands on its place alone.
    expect(isSameSpot(at(8, 3), at(8, 3))).toBe(true);
    expect(isSameSpot(at(8, 3), at(8, 16))).toBe(false);
  });
});

describe("a call's words", () => {
  const call = at(11, 13, stretch([11, 13], [14, 19]));

  it('hold what its block wrote, itself, and nothing before or after them', () => {
    expect(isWithinWordsOf(at(12, 5, stretch([12, 5], [12, 20])), call)).toBe(true);
    expect(isWithinWordsOf(call, call)).toBe(true);
    expect(isWithinWordsOf(at(11, 3, stretch([11, 3], [11, 12])), call)).toBe(false);
    expect(isWithinWordsOf(at(15, 3, stretch([15, 3], [15, 12])), call)).toBe(false);
    expect(isWithinWordsOf(at(12, 5), { ...call, module: '/pkg/other' })).toBe(false);
    expect(isWithinWordsOf(at(12, 5), undefined)).toBe(false);
  });

  it('are its line, where it says none', () => {
    expect(isWithinWordsOf(at(11, 30), at(11, 13))).toBe(true);
    expect(isWithinWordsOf(at(12, 5), at(11, 13))).toBe(false);
  });

  it('hold every stretch nested in them, and what is nested in that', () => {
    // Nested by how they are built: six points in order, each stretch between a pair of them.
    const nested = fc
      .array(point, { minLength: 6, maxLength: 6 })
      .map((points) => points.toSorted((a, b) => a[0] - b[0] || a[1] - b[1]))
      .map((points) =>
        [0, 1, 2].map((depth) => {
          const [from, to] = [points[depth] ?? first, points[5 - depth] ?? first];
          return { ...at(from[0], from[1]), words: stretch(from, to) };
        }),
      );
    fc.assert(
      fc.property(nested, ([outer, middle, inner]) => {
        expect(isWithinWordsOf(inner ?? at(1, 1), inner)).toBe(true);
        expect(isWithinWordsOf(inner ?? at(1, 1), middle)).toBe(true);
        expect(isWithinWordsOf(middle ?? at(1, 1), outer)).toBe(true);
        expect(isWithinWordsOf(inner ?? at(1, 1), outer)).toBe(true);
      }),
    );
  });
});

describe('the lines a stand covers', () => {
  it('go from where its statement begins to where its words end', () => {
    // A statement begun on line 5 whose first call, of two lines, is written on line 7.
    const stand = at(5, 3, stretch([7, 5], [8, 2]));
    expect([4, 5, 6, 7, 8, 9].map((line) => isOnLinesOf(stand, at(line, 1)))).toEqual([
      false,
      true,
      true,
      true,
      true,
      false,
    ]);
    expect(isOnLinesOf(stand, undefined)).toBe(false);
    expect(isOnLinesOf(at(5, 3), at(5, 40))).toBe(true);
  });
});
