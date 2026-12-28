/**
 * Types that multiply through their fields are refused by the budget of §8.1 in bounded memory,
 * in a check and in a build alike: before it, each ran its process out of memory with no
 * diagnostic. Run as users run it, under a heap a quarter of what 14 of the 24 levels took
 * unbounded, so the bound is memory and never seconds.
 */

import { describe, expect, it } from 'vitest';
import { istaProcessWith } from '../built-modules.test-kit.ts';
import { tempProject } from '../project.test-kit.ts';
import { longTestTimeout } from '../timeouts.ts';

const levels = 24;
const heap = Object.fromEntries([['NODE_OPTIONS', '--max-old-space-size=512']]);

/** `W0`..`Wn`, each naming the next at two types built from its own argument, as `field` writes. */
function chain(
  count: number,
  field: (name: string, type: string) => string,
  last = 'v: T?',
): string {
  const steps = Array.from({ length: count }, (_, at) => {
    const next = `W${at + 1}`;
    return `struct W${at}<T> { ${field('a', `${next}<(T, T)>?`)}, ${field('b', `${next}<Array<T>>?`)} }`;
  });
  return [...steps, `struct W${count}<T> { ${last} }`].join('\n');
}

/** The codes of the errors `text` reports, in its order. */
function errorsIn(text: string): readonly string[] {
  return [...text.matchAll(/error (?<code>\d+):/gu)].map((match) => match.groups?.code ?? '');
}

const written = chain(levels, (name, type) => `${name}: ${type}`);
const main = 'fn main() -> Int: 1\n';

const programs: readonly (readonly [string, string])[] = [
  ['a literal', `${written}\nfn main() -> Int:\n  const w = W0<Int>{a: none, b: none}\n  1\n`],
  ['a parameter', `${written}\nfn held(w: W0<Int>?) -> Int: 1\nfn main() -> Int: held(none)\n`],
  [
    'fields typed by their defaults',
    `${chain(levels, (name, type) => `${name} = none as ${type}`, 'n: Int')}\nfn held(w: W0<Int>?) -> Int: 1\nfn main() -> Int: held(none)\n`,
  ],
  [
    'calls times types',
    [
      chain(8, (name, type) => `${name}: ${type}`),
      ...Array.from(
        { length: 8 },
        (_, at) => `fn f${at}<T>() -> Int: f${at + 1}<(T, T)>() + f${at + 1}<Array<T>>()`,
      ),
      'fn f8<T>() -> Int:\n  const w: W0<T> = W0{a: none, b: none}\n  1',
      'fn main() -> Int: f0<Int>()\n',
    ].join('\n'),
  ],
];

describe('types multiplying through their fields', { timeout: longTestTimeout }, () => {
  it.each(programs)('are refused in bounded memory: %s', (_, source) => {
    const root = tempProject({ 'main.ista': source });
    for (const args of [
      ['check', 'main.ista'],
      ['build', 'main.ista', '--out', 'out.js'],
    ]) {
      const { code, out, err } = istaProcessWith(heap, root, ...args);
      expect({ code, said: errorsIn(out + err) }).toEqual({ code: 1, said: ['5146'] });
    }
  });

  // Counting is itself within the bound: a chain that doubles nowhere, each naming the next at
  // `Array<T>`, is one instantiation a level, of 180,300 types in all at 600 levels. Sets kept per
  // declaration summed to millions (P16's for functions took 4.5 GB at 600). At 200 levels it is
  // within the count but nests a type 200 deep, which no later walk survives (a build ended in a
  // RangeError): refused as past the budget; 90 levels build.
  const chains = {
    types: (count: number) =>
      [
        ...Array.from(
          { length: count },
          (_, at) => `struct W${at}<T> { a: W${at + 1}<Array<T>>? }`,
        ),
        `struct W${count}<T> { v: T? }`,
        'fn held(w: W0<Int>?) -> Int: 1\nfn main() -> Int: held(none)\n',
      ].join('\n'),
    functions: (count: number) =>
      [
        ...Array.from(
          { length: count },
          (_, at) => `fn f${at}<T>(x: Array<T>) -> Int: f${at + 1}<Array<T>>([])`,
        ),
        `fn f${count}<T>(x: Array<T>) -> Int: x.length()`,
        'fn main() -> Int: f0<Int>([])\n',
      ].join('\n'),
  };
  it.each([
    ['types', 90, { code: 0, refused: false }],
    ['types', 200, { code: 1, refused: true }],
    ['types', 600, { code: 1, refused: true }],
    ['functions', 90, { code: 0, refused: false }],
    ['functions', 600, { code: 1, refused: true }],
  ] as const)(
    'are counted in bounded memory where none doubles: %s, %i levels',
    (kind, count, expected) => {
      const root = tempProject({ 'main.ista': chains[kind](count) });
      for (const args of [
        ['check', 'main.ista'],
        ['build', 'main.ista', '--out', 'out.js'],
      ]) {
        const { code, out, err } = istaProcessWith(heap, root, ...args);
        expect({ code, refused: (out + err).includes('error 5146') }).toEqual(expected);
      }
    },
  );

  it('are refused where a generic function never called makes one, by a check', () => {
    const never = 'fn never<T>() -> Int:\n  const w: W0<T> = W0{a: none, b: none}\n  1\n';
    const root = tempProject({ 'main.ista': `${written}\n${never}${main}` });
    const { code, out, err } = istaProcessWith(heap, root, 'check', 'main.ista');
    expect({ code, said: errorsIn(out + err) }).toEqual({ code: 1, said: ['5146', '5146'] });
  });
});
