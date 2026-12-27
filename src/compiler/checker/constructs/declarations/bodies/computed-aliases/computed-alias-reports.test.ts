/**
 * What a failing computed alias says (§4.6): a cycle names every link and is the same in every
 * order of the declarations, nothing untrue is reported beside it, and a result outside what a use
 * may hold names what it is outside of.
 */

import { describe, expect, it } from 'vitest';
import { reportedMessages } from '../../../../check.test-kit.ts';

/** Each message of the module `declarations` make, in one order, whichever line they stand on. */
const said = (declarations: readonly string[]) =>
  reportedMessages(...declarations).messages.toSorted();

describe('a cycle through a computed alias', () => {
  const constant = 'const c: K? = none';
  const rest = [
    'fn used() -> Int:\n  if c == none: 1 else: 2',
    'fn k() -> Type:\n  if used() == 1: return Type.of<Int>()\n  Type.of<String>()',
    'type K = k()',
    'fn uk(x: K): ()',
  ];

  it('reports the same with a constant of its type first or last', () => {
    expect(said([constant, ...rest])).toEqual(said([...rest, constant]));
  });

  const through = [
    'trait Shows { fn show(self: Self) -> Int }',
    'struct S1 { n: Int }',
    'fn show(self: S1) -> Int:\n  const x: Array<H> = []\n  x.length()',
    'fn i() -> Type:\n  const v: any(Shows) = S1{n: 1}\n  if v.show() == 0: return Type.of<Int>()\n  Type.of<String>()',
    'type H = i()',
    'fn uh(x: H): ()',
  ];

  it('names the same links through a witness in either order', () => {
    expect(said(through)).toEqual(said(through.toReversed()));
  });

  it('names a generic function it passes through', () => {
    const messages = said([
      'struct Row { id: Int }',
      'fn f<R: {}>() -> Type:\n  used<R>()\n  Type.of<Int>()',
      'fn used<R: {}>():\n  const x: Array<I<R>> = []',
      'type I<R: {}> = f<R>()',
      'fn u(x: I<Row>): ()',
    ]);
    expect(messages.join('\n')).toContain("'used'");
  });

  it('does not ask a function for the return type it declares', () => {
    const messages = said([
      'fn e() -> Array<E>: []',
      'fn f() -> Type:\n  const n = e()\n  Type.of<Int>()',
      'type E = f()',
    ]);
    expect(messages.join('\n')).not.toContain('needs a declared return type');
  });
});

it('a result of a kind a use may not hold is reported with what it is not', () => {
  const messages = said([
    'fn mk<T>() -> Type: Type.of<T>()',
    'type Free<T> = mk<T>()',
    'fn f(x: Free<Future<Int, Live>>): ()',
  ]);
  expect(messages.join('\n')).not.toContain('not ,');
});
