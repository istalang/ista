/** The parts a step is drawn by, a line each: where each starts, ends and stands among them. */

import type { SiteWords } from '@istalang/ista/playground';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { stepParts } from './step-parts.ts';

/** Every line's text ends at this column. */
const END = 40;
const endOf = () => END;

/** A step's words: from a column of a line to a column of the same line or a later one. */
const words: fc.Arbitrary<SiteWords> = fc
  .record({
    line: fc.integer({ min: 1, max: 50 }),
    lines: fc.integer({ min: 0, max: 6 }),
    from: fc.integer({ min: 1, max: END - 1 }),
    to: fc.integer({ min: 2, max: END }),
  })
  .filter(({ lines, from, to }) => lines > 0 || from < to)
  .map(({ line, lines, from, to }) => ({
    from: { line, column: from },
    to: { line: line + lines, column: to },
  }));

describe('the parts of a step', () => {
  it('is one part on one line, over the step’s own words', () => {
    const step = { from: { line: 24, column: 9 }, to: { line: 24, column: 52 } };
    expect(stepParts(step, endOf)).toEqual([{ line: 24, from: 9, to: 52, shape: 'only' }]);
  });

  it('starts a later line at its very beginning and ends each with its text', () => {
    const step = { from: { line: 16, column: 11 }, to: { line: 18, column: 30 } };
    expect(stepParts(step, endOf)).toEqual([
      { line: 16, from: 11, to: END, shape: 'first' },
      { line: 17, from: 1, to: END, shape: 'middle' },
      { line: 18, from: 1, to: 30, shape: 'last' },
    ]);
  });

  it('covers every line of any step once, in order, from its first column to its last', () => {
    fc.assert(
      fc.property(words, (step) => {
        const parts = stepParts(step, endOf);
        const lines = parts.map(({ line }) => line);
        const expected = Array.from(
          { length: step.to.line - step.from.line + 1 },
          (_, at) => step.from.line + at,
        );
        expect(lines).toEqual(expected);
        expect(parts.at(0)?.from).toBe(step.from.column);
        expect(parts.at(-1)?.to).toBe(step.to.column);
        expect(parts.slice(1).every(({ from }) => from === 1)).toBe(true);
        expect(parts.slice(0, -1).every(({ to }) => to === END)).toBe(true);
        const shapes = parts.map(({ shape }) => shape);
        expect(shapes.filter((shape) => shape === 'first' || shape === 'only')).toHaveLength(1);
        expect(shapes.filter((shape) => shape === 'last' || shape === 'only')).toHaveLength(1);
      }),
    );
  });
});
