/**
 * The literal reader (literal-value.ts) is a shortcut and never a second meaning (§5.1): what it
 * reads with no run is the value a run of the same expression gives, held by a property over
 * generated literal values, each read both ways; and what it doesn't read runs, a value held in an
 * `any` type among it.
 */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { checkedValues } from './computed-values.test-kit.ts';

/** A literal expression, and the type it is written for. */
interface Written {
  readonly type: string;
  readonly text: string;
}

const declarations = [
  'struct Spot { a: Int, b: String = "d", c: Float = 2 }',
  'enum Side { Left, Right }',
  'enum End { Open, At(n: Int, again: Int = -1) }',
].join('\n');

const integer = fc.bigInt({ min: -99n, max: 99n }).map(String);
const fraction = fc.tuple(integer, fc.integer({ min: 0, max: 99 })).map(([n, f]) => `${n}.${f}`);
const text = fc.stringMatching(/^[a-z ]{0,6}$/u).map((value) => `"${value}"`);

const written = fc.letrec<{ value: Written }>((tie) => {
  const two = fc.tuple(tie('value'), tie('value'));
  const leaf = fc.oneof(
    integer.map((value) => ({ type: 'Int', text: value })),
    fc.oneof(integer, fraction).map((value) => ({ type: 'Float', text: value })),
    text.map((value) => ({ type: 'String', text: value })),
    fc.boolean().map((value) => ({ type: 'Bool', text: String(value) })),
    fc.oneof(integer, text).map((value) => ({ type: 'Int | String', text: value })),
    fc.constantFrom('Side.Left', 'Right').map((value) => ({ type: 'Side', text: value })),
    fc.tuple(integer, fc.option(integer)).map(([n, again]) => ({
      type: 'End',
      text: again === null ? `End.At(${n})` : `At(again: ${again}, n: ${n})`,
    })),
    fc.tuple(integer, fc.option(text), fc.option(integer)).map(([a, b, c]) => ({
      type: 'Spot',
      text: `Spot{a: ${a}${b === null ? '' : `, b: ${b}`}${c === null ? '' : `, c: ${c}`}}`,
    })),
  );
  return {
    value: fc.oneof(
      { maxDepth: 3 },
      leaf,
      tie('value').map(({ type, text: value }) => ({ type: `(${type})?`, text: value })),
      tie('value').map(({ type }) => ({ type: `(${type})?`, text: 'none' })),
      two.map(([first, second]) => ({
        type: `(${first.type}, ${second.type})`,
        text: `(${first.text}, ${second.text})`,
      })),
      tie('value').map(({ type, text: value }) => ({
        type: `Array<${type}>`,
        text: `[${value}, ${value}]`,
      })),
      fc.tuple(text, text, tie('value')).map(([first, second, { type, text: value }]) => ({
        type: `Map<String, ${type}>`,
        text: `[${first}: ${value}, ${second}: ${value}]`,
      })),
    ),
  };
}).value;

describe('a value read from literal syntax', () => {
  it('is the value a run of the same expression gives', () => {
    fc.assert(
      fc.property(written, ({ type, text: value }) => {
        const { codes, runs, constant } = checkedValues(
          [
            declarations,
            `const direct: ${type} = ${value}`,
            `const byRun: ${type} = { const inside: ${type} = ${value}; inside }`,
          ].join('\n'),
        );
        expect({ codes, runs }).toEqual({ codes: [], runs: 1 });
        expect(constant('direct')).toEqual(constant('byRun'));
      }),
      { numRuns: 100 },
    );
  });

  it.each([
    ['a negative number', 'const limit = -3'],
    ['a number its place makes a Float', 'const ratio: Float = 2'],
    ['a struct literal, a field left to its default', 'const origin = Spot{a: 0}'],
    ['a tuple', 'const pair = (1, "x")'],
    ['a value put into a union', 'const either: Int | String = "s"'],
    ['a lambda capturing nothing', 'const next = fn(n: Int) -> Int: n + 1'],
    ['a variant with no fields', 'const side = Side.Left\nconst bare: Side = Right'],
    [
      'a variant of literal arguments and a default',
      'const ends = [End.At(3), End.At(n: 1, again: 2)]',
    ],
    ['a map of arrays of optionals', 'const names: Map<String, Array<Int?>> = ["a": [1, none]]'],
    [
      'an annotation of a struct with no fields',
      'struct Marker\n@Marker\nstruct Marked { n: Int }',
    ],
    [
      'an annotation of literal data',
      'struct Label { text: String, spots: Array<Spot> = [] }\n@Label{text: "kept"}\nstruct Marked { n: Int }',
    ],
  ])('needs no run: %s', (_, lines) => {
    const { codes, runs } = checkedValues(`${declarations}\n${lines}`);
    expect({ codes, runs }).toEqual({ codes: [], runs: 0 });
  });

  it.each([
    ['a value held in an `any` type', 'const shown: any(Stringable) = 3'],
    ['a name', 'const limit = 3\nconst copy = limit'],
    ['an operator', 'const sum = 1 + 2'],
    ['a spread', 'const more = [...[1, 2], 3]'],
    ['a variant of a computed argument', 'const end = End.At(1 + 2)'],
    [
      'a lambda in a default',
      'struct Stride { by: fn(Int) -> Int = fn(n): n + 1 }\nconst stride = Stride{}',
    ],
  ])('leaves %s to a run', (_, main) => {
    expect(checkedValues(`${declarations}\n${main}`)).toMatchObject({ codes: [], runs: 1 });
  });
});
