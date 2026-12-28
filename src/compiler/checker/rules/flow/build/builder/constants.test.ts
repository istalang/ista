/**
 * The constants a flow gives (§4.3): a number written with its sign is the literal it reads as,
 * one constant and no call of a negation, which a table of thousands would resolve each time; and
 * a collection with nothing to compute is one constant, a struct, a tuple or a variant only as an
 * item of one (constants.ts).
 */

import { isDeepStrictEqual } from 'node:util';
import { describe, expect, it } from 'vitest';
import type { FlowFunction, Operation } from '../../../../surface/flow/flow-ir.ts';
import { subjectFlow } from '../flow.test-kit.ts';

/** What `operation` is: a constant by its value, a literal folded by the kind of its form, any other by its kind. */
function told(operation: Operation): unknown {
  if (operation.op === 'make') {
    return operation.made.kind === 'constant' ? `one ${operation.made.form.kind}` : operation.op;
  }
  return operation.op === 'compute' && operation.computation.kind === 'constant'
    ? operation.computation.form
    : operation.op;
}

/** What each operation of `flow` is (`told`), its copies, releases and the block's own `Unit` apart. */
function operationsOf(flow: FlowFunction): readonly unknown[] {
  const unit = (form: unknown) => isDeepStrictEqual(form, { kind: 'primitive', value: null });
  return flow.blocks
    .flatMap(({ operations }) => operations)
    .filter(({ op }) => op !== 'release' && op !== 'copy')
    .map(told)
    .filter((each) => !unit(each));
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

describe('a literal with nothing to compute', () => {
  const declarations = [
    'struct Point { x: Int, tags: Array<Int> }',
    'enum Shape:\n  Dot\n  Line(n: Int)',
  ];

  it.each([
    ['rows of tuples', '[("k", [1, 2]), ("j", [])]'],
    ['structs', '[Point{x: 1, tags: [2]}]'],
    ['variants, some in a union', '[Shape.Line(1), Shape.Dot]'],
    ['a map of tuples', '["a": (1, [2])]', 'map'],
  ])('is one constant where it is a collection: %s', (_, written, kind = 'array') => {
    const flow = subjectFlow(`const a = ${written}`, declarations);
    expect(operationsOf(flow)).toEqual([`one ${kind}`]);
  });

  it('is one constant an optional holds, its numbers as they are taken', () => {
    const flow = subjectFlow('const a: Array<(Int, Float)>? = [(1, 2)]', declarations);
    expect(operationsOf(flow)).toEqual(['one member']);
  });

  it.each([
    ['a tuple', '(1, [2])', [{ kind: 'primitive', value: 1n }, 'one array', 'make']],
    ['a struct', 'Point{x: 1, tags: [2]}', [{ kind: 'primitive', value: 1n }, 'one array', 'make']],
    ['a variant', 'Shape.Line(1)', [{ kind: 'primitive', value: 1n }, 'call']],
  ])('is made of its parts where it stands on its own: %s', (_, written, operations) => {
    expect(operationsOf(subjectFlow(`const a = ${written}`, declarations))).toEqual(operations);
  });

  it('is one constant as an item beside a computed one', () => {
    const flow = subjectFlow('const n = 1\nconst a = [(1, [2]), (n, [3])]', declarations);
    expect(operationsOf(flow)).toEqual([
      { kind: 'primitive', value: 1n },
      'one tuple',
      'one array',
      'make',
      'make',
    ]);
  });
});
