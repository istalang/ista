/**
 * The constants a flow gives (§4.3): a number written with its sign is the literal it reads as,
 * one constant and no call of a negation, which a table of thousands would resolve each time.
 */

import { describe, expect, it } from 'vitest';
import type { FlowFunction } from '../../../surface/flow/flow-ir.ts';
import { subjectFlow } from './flow.test-kit.ts';

/** What each operation of `flow` is, the block's own `Unit` apart: a constant by its value, any other by its kind. */
function operationsOf(flow: FlowFunction): readonly unknown[] {
  return flow.blocks.flatMap(({ operations }) =>
    operations.flatMap((operation) => {
      if (operation.op === 'release' || operation.op === 'copy') {
        return [];
      }
      const form =
        operation.op === 'compute' && operation.computation.kind === 'constant'
          ? operation.computation.form
          : undefined;
      if (form?.kind === 'primitive' && form.value === null) {
        return [];
      }
      return [form ?? operation.op];
    }),
  );
}

describe('a number written with its sign', () => {
  it.each([
    ['-5', -5n],
    ['-(5)', -5n],
    ['-1.5', -1.5],
    ['-0.0', -0],
  ])('%s is one constant', (written, value) => {
    const flow = subjectFlow(`const a = ${written}`, []);
    expect(operationsOf(flow)).toEqual([{ kind: 'primitive', value }]);
  });

  it('is a call where it negates a value', () => {
    const flow = subjectFlow('const a = 5\nconst b = -a', []);
    expect(operationsOf(flow)).toEqual([{ kind: 'primitive', value: 5n }, 'call']);
  });
});
