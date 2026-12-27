/**
 * A collection with nothing to compute is written as the one constant the flow gives it as
 * (operations.ts `madeConstant`, checker/rules/flow/build/constants.ts): whatever its depth, its
 * function builds none of its parts in registers, so a table of thousands of rows costs its code
 * one instruction; a part computed leaves only itself and what holds it built in code.
 */

import { describe, expect, it } from 'vitest';
import { definitionOf } from '../../../../test/main-runs.test-kit.ts';
import { longTestTimeout } from '../../../../test/timeouts.ts';

const builders = new Set(['tuple', 'struct', 'variant', 'array', 'map', 'intoUnion']);

/**
 * How many instructions of `subject`, giving `literal` as a `type`, build values or read constants,
 * and how many of those reads are `fresh`, a copy of the reader's own.
 */
function builtIn(
  type: string,
  literal: string,
): { readonly built: number; readonly constants: number; readonly fresh: number } {
  const { functions } = definitionOf(`struct Point { x: Int, y: Int? }
enum Shape:
  Dot
  Circle(radius: Float)

fn subject(seed: Int) -> ${type}: ${literal}

live async fn main() -> Bool: subject(1) == subject(2)
`);
  const subject = functions.find((each) => each.kind === 'code' && each.name.endsWith('.subject'));
  const instructions = subject?.kind === 'code' ? subject.instructions : [];
  const constants = instructions.filter((each) => each.kind === 'constant');
  return {
    built: instructions.filter(({ kind }) => builders.has(kind)).length,
    constants: constants.length,
    fresh: constants.filter((each) => each.fresh === true).length,
  };
}

describe('a literal with nothing to compute', { timeout: longTestTimeout }, () => {
  it.each([
    ['rows of tuples and arrays', 'Array<(String, Array<Int>)>', '[("k", [1, 2, 3]), ("j", [4])]'],
    [
      'structs, an optional field given and left none',
      'Array<Point>',
      '[Point{x: 1, y: none}, Point{x: 2, y: 3}]',
    ],
    ['a map, a literal taken as a Float', 'Map<String, Float>', '["a": 1, "b": 2.5]'],
    [
      'variants in a union, one with fields',
      'Array<Shape | Int>',
      '[Shape.Circle(1.5), Shape.Dot, 4]',
    ],
    [
      'negated numbers, which are literals (§4.3)',
      'Array<Int>',
      '[-1, 2, -3, 4, -5, 6, -7, 8, -9]',
    ],
    ['a negated number inside a row', 'Array<(Float, Point)>', '[(-1.5, Point{x: -1, y: -2})]'],
  ])('is one constant: %s', (_, type, literal) => {
    expect(builtIn(type, literal)).toEqual({ built: 0, constants: 1, fresh: 1 });
  });

  it('builds an array of a few numbers where it stands, of constants as they were before', () => {
    expect(builtIn('Array<Int>', '[-1, 2]')).toEqual({ built: 1, constants: 2, fresh: 0 });
    expect(builtIn('Array<String>', '[]')).toEqual({ built: 1, constants: 0, fresh: 0 });
  });

  it('builds in code only what a computed part sits in', () => {
    // The array of `seed`, its tuple and the rows; the first row is a constant.
    expect(builtIn('Array<(String, Array<Int>)>', '[("k", [1, 2, 3]), ("j", [seed])]')).toEqual({
      built: 3,
      constants: 2,
      fresh: 1,
    });
  });

  it.each([
    ['a `none` an optional holds', 'Array<Int>?', 'none'],
    ['a number', 'Int', '-4'],
    ['a literal taken as a Float', 'Float', '1'],
    ['a string in a union', 'String | Int', '"s"'],
  ])("is the pool's own, as before, where no code built it: %s", (_, type, literal) => {
    expect(builtIn(type, literal)).toEqual({ built: 0, constants: 1, fresh: 0 });
  });
});
