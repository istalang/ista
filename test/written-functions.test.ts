/**
 * A side program's code written from what earlier ones wrote of the entries they share
 * (src/codegen/written-functions.ts) is, character for character, the code it is written as alone,
 * whichever programs wrote before it: each numbers its functions, types, constants and
 * dictionaries its own way.
 */

import fc from 'fast-check';
import { expect, it } from 'vitest';
import { emitProgram } from '../src/codegen/emit.ts';
import {
  callProgram,
  calls,
  snapshotOf,
} from '../src/compiler/lowering/tables/kept/snapshot-calls.test-kit.ts';
import { longTestTimeout } from './timeouts.ts';

it('writes a program from kept functions as it writes it alone', {
  timeout: longTestTimeout,
}, () => {
  fc.assert(
    fc.property(
      fc.shuffledSubarray([...calls], { minLength: 2 }),
      fc.integer({ min: 1, max: 2 }),
      (order, times) => {
        const snapshot = snapshotOf();
        for (const call of order.flatMap((each) => Array.from({ length: times }, () => each))) {
          const { definition, written } = callProgram(call, snapshot);
          expect(emitProgram(definition, { written })).toEqual(emitProgram(definition));
        }
      },
    ),
    { numRuns: 50 },
  );
});

it('writes only the call itself where another program wrote all it reaches', () => {
  const snapshot = snapshotOf();
  const first = callProgram('ints', snapshot);
  emitProgram(first.definition, { written: first.written });
  const { definition, written } = callProgram('ints', snapshot);
  const unwritten = definition.functions.filter(
    (entry, index) =>
      entry.kind === 'code' &&
      written?.get(definition.functionKeys[index] ?? 0n)?.written === undefined,
  );
  expect(unwritten.map(({ name }) => name)).toEqual([expect.stringContaining('ints')]);
});
