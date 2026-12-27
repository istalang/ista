/**
 * A constant's call lowered after others of its snapshot, taking over what they kept
 * (snapshot-lowering.ts), lowers to the Definition it lowers to with nothing kept, byte for byte,
 * whichever calls came before it and in whatever order (snapshot-calls.test-kit.ts).
 */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { longTestTimeout } from '../../../../../test/timeouts.ts';
import { definitionBytes } from '../../../../definition/definition.ts';
import { contentHash } from '../../../../definition/formats/binary-format.ts';
import { isError } from '../../../../foundation/diagnostics/diagnostic.ts';
import { renderDiagnostics } from '../../../../foundation/diagnostics/render.ts';
import { diagnose } from '../../../compile.ts';
import {
  type Call,
  callProgram,
  calls,
  checker,
  type Kept,
  snapshotOf,
} from './snapshot-calls.test-kit.ts';
import { StdLowering } from './std-lowering.ts';

/** The key of a side program's own call, which no other program holds. */
const sideCall = /^sideCall:/u;

/** A side program's own call, or an entry of the functions putting a value into an `any` or testing one. */
const callOrVariantReader = /^sideCall:|"ints"|"isOne"/u;

/** The side program calling `call`, taking over what `kept` holds, its Definition's hash. */
function callHash(call: Call, kept: Kept, observe?: (key: string) => void): string {
  return contentHash(definitionBytes(callProgram(call, kept, observe).definition));
}

describe("a constant's call lowered after others of its snapshot", () => {
  it('is of a program with no mistake', () => {
    expect(renderDiagnostics(diagnose(checker.program), isError)).toEqual([]);
  });

  it('lowers only the call itself where the others lowered all it reaches', () => {
    const snapshot = snapshotOf();
    for (const call of ['sums', 'both'] as const) {
      callHash(call, snapshot);
    }
    const lowered: string[] = [];
    callHash('sums', snapshot, (key) => lowered.push(key));
    expect(lowered).toEqual([expect.stringMatching(sideCall)]);
  });

  it("lowers again only what names an any type's variants, each program's own", () => {
    const snapshot = snapshotOf();
    for (const call of ['ints', 'floats', 'both'] as const) {
      callHash(call, snapshot);
    }
    const lowered: string[] = [];
    callHash('ints', snapshot, (key) => lowered.push(key));
    expect(lowered.filter((key) => !sideCall.test(key))).not.toEqual([]);
    for (const key of lowered) {
      expect(key).toMatch(callOrVariantReader);
    }
  });

  it('lowers to what it lowers to with nothing kept, whatever came before it', {
    timeout: longTestTimeout,
  }, () => {
    const cold = new Map(calls.map((call) => [call, callHash(call, { std: new StdLowering() })]));
    fc.assert(
      fc.property(
        fc.shuffledSubarray([...calls], { minLength: 2 }),
        fc.integer({ min: 1, max: 2 }),
        (order, times) => {
          const snapshot = snapshotOf();
          for (const call of order.flatMap((each) => Array.from({ length: times }, () => each))) {
            expect(callHash(call, snapshot)).toBe(cold.get(call));
          }
        },
      ),
      { numRuns: 50 },
    );
  });
});
