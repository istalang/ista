/**
 * A constant may be a large table written out (§5.1): every value the build computes is run, and a
 * literal with nothing to compute is one constant of its code
 * (checker/rules/flow/build/builder/constants.ts), so its size is no limit on what a build's runner
 * holds or the code generator walks. Run as users run it, since only the built command's runner, a
 * worker, has a memory limit.
 *
 * A function giving such a table is checked as code is, by every rule of its body. With nothing to
 * compute it is one value of its flow, so 20,000 rows check in half a gigabyte of heap, where each
 * part was a temporary of the lifetimes' relations and took minutes and gigabytes. Rows computing
 * a part are temporaries still, and their relations' rows as wide as the body has values (tracker
 * B967): 5,000 of them are held here, in a test's time.
 */

import { describe, expect, it } from 'vitest';
import { istaProcess, istaProcessWith } from '../built-modules.test-kit.ts';
import { tempProject } from '../project.test-kit.ts';
import { longTestTimeout } from '../timeouts.ts';

/** `count` items, each `item` of its position, as the items of one literal. */
function items(count: number, item: (at: number) => string): string {
  return Array.from({ length: count }, (_, at) => item(at)).join(', ');
}

const tables: readonly (readonly [string, string])[] = [
  ['500,000 Ints', `const table: Array<Int> = [${items(500_000, String)}]\n`],
  [
    '20,000 rows of a String and an array',
    `const table: Array<(String, Array<Int>)> = [${items(20_000, (at) => `("k", [${at}, 2, 3])`)}]\n`,
  ],
  [
    '20,000 rows of numbers written with their sign',
    `const table: Array<(String, Array<Int>)> = [${items(20_000, (at) => `("k", [-${at}, -2, 3])`)}]\n`,
  ],
  [
    '16,000 structs',
    `struct P { a: Int }\nconst table: Array<P> = [${items(16_000, (at) => `P{a: ${at}}`)}]\n`,
  ],
];

describe('a constant written as a literal of many items', { timeout: longTestTimeout }, () => {
  it.each(tables)('checks %s', (_, source) => {
    const root = tempProject({ 'main.ista': source });
    const { code, out, err } = istaProcess(root, 'check', 'main.ista');
    // What it said is asserted only to show it where the code is not 0.
    expect({ code, said: (out + err).slice(0, 120) }).toEqual({
      code: 0,
      said: expect.any(String),
    });
  });
});

const rowsOf = 'Array<(String, Array<Int>)>';
const functions: readonly (readonly [string, string])[] = [
  [
    '20,000 rows with nothing to compute',
    `fn table() -> ${rowsOf}: [${items(20_000, (at) => `("k", [${at}, 2, 3])`)}]\n`,
  ],
  [
    '5,000 rows each computing a part',
    `fn table(n: Int) -> ${rowsOf}: [${items(5000, () => '("k", [n, 2, 3])')}]\n`,
  ],
];

describe('a function giving a large literal', { timeout: longTestTimeout }, () => {
  it.each(functions)('checks %s in half a gigabyte of heap', (_, source) => {
    const root = tempProject({ 'main.ista': source });
    const heap = Object.fromEntries([['NODE_OPTIONS', '--max-old-space-size=512']]);
    const { code, out, err } = istaProcessWith(heap, root, 'check', 'main.ista');
    expect({ code, said: (out + err).slice(0, 120) }).toEqual({
      code: 0,
      said: expect.any(String),
    });
  });
});
