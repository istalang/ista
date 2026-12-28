/**
 * A constant baked into the code (literal.ts) is the value it spells, on one line, so the line
 * each instruction stands on (entry.ts) is unmoved; one built where it stands is the same value
 * made by the run's builders, at the units the instructions building it spend.
 */

import fc from 'fast-check';
import { expect, it } from 'vitest';
import {
  arrayValue,
  mapValue,
  structValue,
  tupleValue,
  variantValue,
} from '../definition/values/builders.ts';
import { valueArbitrary } from '../definition/values/values.test-kit.ts';
import type { Value } from '../definition/values/values.ts';
import { recordUnits } from '../foundation/language/fuel-units.ts';
import { builtInPlace, literal } from './literal.ts';

/** A JavaScript line break, which moves every line after it. */
const lineBreak = /[\n\r\u2028\u2029]/u;

it('spells any value as the expression giving it back, on one line', () => {
  fc.assert(
    fc.property(valueArbitrary({ typed: true }), (value) => {
      const text = literal(value);
      expect(lineBreak.test(text)).toBe(false);
      expect(new Function(`return ${text};`)()).toStrictEqual(value);
    }),
  );
});

/** What `text`, the calls of the run's builders, gives. */
function builtBy(text: string): Value {
  const builders = {
    tuple: tupleValue,
    array: arrayValue,
    struct: structValue,
    variant: variantValue,
    mapOf: mapValue,
  };
  return new Function(...Object.keys(builders), `return ${text};`)(...Object.values(builders));
}

it('builds where it stands the value a small constant is, on one line', () => {
  fc.assert(
    fc.property(valueArbitrary({ typed: true }), (value) => {
      const built = builtInPlace(value, String);
      fc.pre(built !== undefined);
      expect(lineBreak.test(built.text)).toBe(false);
      expect(literal(builtBy(built.text))).toBe(literal(value));
    }),
  );
});

it('prices a constant built where it stands as its instructions, and leaves a large one to the pool', () => {
  const row = tupleValue([1n, 2n]);
  expect(builtInPlace(arrayValue([row]), String)).toEqual({
    text: 'array([tuple([1n, 2n])])',
    units: 2 * recordUnits + 3,
  });
  expect(builtInPlace(mapValue([['a', 1n]]), String)?.units).toBe(recordUnits);
  // A node with no part is priced as one built, as the pool's walk prices it (lifetimes.test.ts).
  const colours = arrayValue([0, 1, 2].map((variant) => variantValue(0, variant, [])));
  expect(builtInPlace(colours, String)?.units).toBe(recordUnits + 3 + 3 * recordUnits);
  expect(builtInPlace(arrayValue(Array.from({ length: 16 }, () => 0n)), String)).toBeUndefined();
});
