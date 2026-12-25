/**
 * How a report names the function value a call calls: as its callee is written, a bare name or a
 * member's own (`calleeNameOf`), as a method call's is; by its type where the callee is no name.
 */

import { expect, it } from 'vitest';
import { messagesOf } from '../../../check.test-kit.ts';

const declared = 'struct S { f: fn(Int) -> Int }';

it.each([
  ['s.f(1, 2)', "'f' takes 1 argument, found 2."],
  ['(s.f)(1, 2)', "'f' takes 1 argument, found 2."],
  ['s.f<Int>(1)', "'f' takes 0 type arguments, found 1."],
  ['g(1, 2)', "'g' takes 1 argument, found 2."],
  ['[g][0](1, 2)', "'fn(Int) -> Int' takes 1 argument, found 2."],
])('names the callee of %s as written', (call, message) => {
  const source = [declared, `fn a(s: S, g: fn(Int) -> Int) -> Int: ${call}`];
  expect(messagesOf(source.join('\n'))).toEqual([message]);
});

it('names a member callee in a report of its mark', () => {
  const source = ['struct T { f: ista fn(Int) -> Int }', 'fn a(t: T) -> Int: t.f(1)'];
  expect(messagesOf(source.join('\n'))).toEqual([
    "'a' calls ista 'f'; declare it 'ista fn' (§9.1).",
  ]);
});
