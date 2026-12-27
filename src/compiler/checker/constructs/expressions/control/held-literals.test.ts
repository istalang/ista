/**
 * §4.2 over random nestings, where the conformance cases fix a few shapes: however `if`, `match`
 * and `??` nest and whatever order their values take, a written literal stays one exactly where a
 * typed value among all that agree holds it, and the join is the same in an array, in a type
 * parameter's arguments and in an inferred lambda's result.
 */

import fc from 'fast-check';
import { expect, it } from 'vitest';
import { messagesOf } from '../../../check.test-kit.ts';

type Value =
  | { readonly kind: 'typed' | 'none' }
  | { readonly kind: 'literal'; readonly text: 'low' | 'high' | 'other' }
  | { readonly kind: 'if' | 'match' | 'fallback'; readonly parts: readonly Value[] };

const leaf = fc.oneof(
  fc.constant<Value>({ kind: 'typed' }),
  fc.constant<Value>({ kind: 'none' }),
  fc.constantFrom('low', 'high', 'other').map((text): Value => ({ kind: 'literal', text })),
);

const { value } = fc.letrec<{ value: Value }>((tie) => ({
  value: fc.oneof(
    { depthSize: 'medium', withCrossShrink: true },
    leaf,
    fc.tuple(tie('value'), tie('value')).map((parts): Value => ({ kind: 'if', parts })),
    fc
      .tuple(tie('value'), tie('value'), tie('value'))
      .map((parts): Value => ({ kind: 'match', parts })),
    // A leaf alone: `??`'s right side takes its expected type from the left (debts.md).
    leaf.map((part): Value => ({ kind: 'fallback', parts: [part] })),
  ),
}));

/**
 * `of` written inline, a `match` in parentheses. `depth` indents its cases, more for each later
 * one, as a `match` opening on an earlier one's last case must be indented past it.
 */
function written(of: Value, depth: { at: number }): string {
  const all = () => ('parts' in of ? of.parts.map((part) => written(part, depth)) : []);
  switch (of.kind) {
    case 'typed':
      return 'level()';
    case 'none':
      return 'none';
    case 'literal':
      return `"${of.text}"`;
    case 'if': {
      const [then, otherwise] = all();
      return `(if c: ${then} else: ${otherwise})`;
    }
    case 'match': {
      depth.at += 1;
      const indent = '  '.repeat(depth.at);
      const [first, second, rest] = all();
      return `(match next():\n${indent}case 0: ${first}\n${indent}case 1: ${second}\n${indent}case _: ${rest})`;
    }
    default:
      return `(maybe() ?? ${all().join('')})`;
  }
}

/** Every value that is no branching, a `??`'s optional left side as the typed value it is. */
function leaves(of: Value): readonly Value[] {
  if (!('parts' in of)) {
    return [of];
  }
  const own: readonly Value[] = of.kind === 'fallback' ? [{ kind: 'typed' }] : [];
  return [...own, ...of.parts.flatMap(leaves)];
}

/**
 * The type §4.2 gives all of `values` together where a typed value is among them; undefined where
 * none is, which this property doesn't state.
 */
function joined(values: readonly Value[]): string | undefined {
  const all = values.flatMap(leaves);
  if (!all.some((each) => each.kind === 'typed')) {
    return undefined;
  }
  const held = all.every((each) => each.kind !== 'literal' || each.text !== 'other');
  const present = held ? '"low" | "high"' : 'String';
  if (!all.some((each) => each.kind === 'none')) {
    return present;
  }
  return held ? `${present} | None` : `${present}?`;
}

const places = {
  value: (values: readonly string[]) => values[0] ?? '',
  items: (values: readonly string[]) => `[${values.join(', ')}]`,
  arguments: (values: readonly string[]) => `pick(${values.join(', ')})`,
  lambda: (values: readonly string[]) => `(fn(): ${values[0]})()`,
} as const;

/** Declares `probe`'s value and asks for it as an `Int`, so the error spells its type. */
function probe(place: keyof typeof places, values: readonly Value[], index: number): string {
  const depth = { at: 1 };
  const expression = places[place](values.map((each) => written(each, depth)));
  return `fn probe${index}(c: Bool) -> Int:\n  const r = ${expression}\n  r\n`;
}

const prelude = [
  'fn level() -> "low" | "high": "low"',
  'fn maybe() -> ("low" | "high")?: none',
  'fn next() -> Int: 0',
  'fn pick<R>(first: R, second: R) -> R: first',
  '',
].join('\n');

/** A `none` beside a held literal inside a branch of its own, run every time. */
const noneInsideBranch: Value = {
  kind: 'if',
  parts: [{ kind: 'literal', text: 'high' }, { kind: 'none' }],
};

const probed = fc.oneof(
  fc.record({ place: fc.constantFrom('value', 'lambda'), values: fc.tuple(value) }),
  fc.record({ place: fc.constantFrom('items', 'arguments'), values: fc.tuple(value, value) }),
);

it('a literal stays one exactly where a typed value among all that agree holds it (§4.2)', () => {
  fc.assert(
    fc.property(fc.array(probed, { minLength: 1, maxLength: 8 }), (cases) => {
      const stated = cases.flatMap(({ place, values }) => {
        const type = joined(values);
        const found = place === 'items' && type !== undefined ? `Array<${type}>` : type;
        return found === undefined ? [] : [{ place, values, found }];
      });
      const module =
        prelude + stated.map((each, at) => probe(each.place, each.values, at)).join('');
      // One type, two spellings.
      const spelled = messagesOf(module).map((message) =>
        message.replaceAll('("low" | "high")?', '"low" | "high" | None'),
      );
      expect(spelled, module).toEqual(stated.map(({ found }) => `Expected Int, found ${found}.`));
    }),
    {
      numRuns: 3000,
      examples: [
        [[{ place: 'items', values: [{ kind: 'typed' }, noneInsideBranch] }]],
        [[{ place: 'arguments', values: [{ kind: 'typed' }, noneInsideBranch] }]],
      ],
    },
  );
}, 500_000);

it.each([
  [
    'const r = [1, if c: "a" else: "b"]',
    'Every element of a collection literal must have one type: expected Int, found String.',
  ],
  [
    'const r = [if c: 1 else: 2, "a"]',
    'Every element of a collection literal must have one type: expected Int, found String.',
  ],
  [
    'const r = pick(1, pick("a", 1))',
    "Can't infer 'R' for 'pick'; give the type arguments explicitly.",
  ],
])('a literal settling after what takes it still names its type, once: %s', (line, message) => {
  const module = `${prelude}fn probe(c: Bool) -> Unit:\n  ${line}\n`;
  expect(messagesOf(module)).toEqual([message]);
});

it.each([
  [
    'const r = Box{v: if c: "a" else: 2.5}',
    ['Every branch must agree on one type: this one is Float, the others String.'],
  ],
  [
    'const r = takeArr([if c: "a" else: (if c: 1 else: "a")])',
    [
      'Expected Array<Int?>, found Array<String>.',
      'Every branch must agree on one type: this one is String, the others Int.',
    ],
  ],
])('a branch that can not join adds no report on what takes it: %s', (line, messages) => {
  const declarations = 'struct Box<T> { v: T }\nfn takeArr(x: Array<Int?>) -> Int: 0\n';
  const module = `${declarations}fn probe(c: Bool) -> Unit:\n  ${line}\n`;
  expect(messagesOf(module)).toEqual(messages);
});
