/**
 * The timeline's scale (docs/work/playground/design-next.md, Clock, on the timeline): the columns
 * are as many and in the same order at any scale, each as many times as wide, and every place of
 * one stays within it, the last on its mark.
 */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { labelsPlaced, labelWidth, laidOut, type PlaceRanked } from './columns.ts';
import { scaleOf, scaleTurns } from './scale.ts';

/** The places of each past column: its moment's, then some steps of it. */
const past = fc
  .array(fc.integer({ min: 0, max: 30 }), { minLength: 1, maxLength: 12 })
  .map((steps) =>
    steps.map((count, moment): readonly PlaceRanked[] => [
      ...Array.from({ length: count }, (_, step) => ({ place: { moment, step }, rank: step })),
      { place: { moment }, rank: count },
    ]),
  );

const turns = fc
  .integer({ min: -scaleTurns * 4, max: scaleTurns * 4 })
  .map((quarter) => quarter / 4);

describe("the timeline's columns at a scale", () => {
  it('are as many times as wide as at none, each place within its own, in the same order', () => {
    fc.assert(
      fc.property(past, fc.nat(3), turns, (columns, coming, turned) => {
        const scale = scaleOf(turned);
        const plain = laidOut(columns, coming, columns.length);
        const scaled = laidOut(columns, coming, columns.length, scale);
        expect(scaled.columns).toHaveLength(plain.columns.length);
        for (const [at, { left, mark }] of scaled.columns.entries()) {
          const unscaled = plain.columns[at];
          expect(mark - left).toBeCloseTo(((unscaled?.mark ?? 0) - (unscaled?.left ?? 0)) * scale);
        }
        expect(scaled.places.map(({ place }) => place)).toEqual(
          plain.places.map(({ place }) => place),
        );
        for (const { column, left } of scaled.places) {
          const within = scaled.columns[column];
          expect(left).toBeGreaterThanOrEqual((within?.left ?? left) - 1e-6);
          expect(left).toBeLessThanOrEqual((within?.mark ?? left) + 1e-6);
        }
        const lefts = scaled.places.map(({ left }) => left);
        expect(lefts).toEqual(lefts.toSorted((one, other) => one - other));
      }),
    );
  });

  it('is the width a column has by itself at the middle of the scale', () => {
    expect(scaleOf(0)).toBe(1);
  });
});

describe("the ruler's times, at a scale", () => {
  it('are written only where each clears the one before it, the first always', () => {
    fc.assert(
      fc.property(past, fc.nat(3), turns, (columns, coming, turned) => {
        const laid = laidOut(columns, coming, columns.length, scaleOf(turned));
        const placed = labelsPlaced(laid.columns);
        expect(placed[0]?.column).toBe(0);
        for (const [at, { left }] of placed.entries()) {
          expect(left).toBeGreaterThanOrEqual(0);
          const before = placed[at - 1];
          expect(left).toBeGreaterThanOrEqual((before?.left ?? -labelWidth) + labelWidth - 1e-6);
        }
      }),
    );
  });

  it('are all written where columns are no narrower than by themselves', () => {
    fc.assert(
      fc.property(
        past,
        fc.nat(3),
        fc.double({ min: 0, max: scaleTurns, noNaN: true }),
        (columns, coming, turned) => {
          const laid = laidOut(columns, coming, columns.length, scaleOf(turned));
          expect(labelsPlaced(laid.columns).map(({ column }) => column)).toEqual(
            laid.columns.map((_, at) => at),
          );
        },
      ),
    );
  });
});
