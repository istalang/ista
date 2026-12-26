/**
 * How a report names the function value a call calls: as its callee is written, a bare name or a
 * member's own (`calleeNameOf`), as a method call's is; by its type where the callee is no name.
 * A callable struct's call reads as written too, never as the `op_call` it runs, and a receiver is
 * no argument the call writes, a method's or a callable struct's.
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

const callable = [
  'struct C { k: Int }',
  'fn op_call(self: C, x: Int) -> Int: x',
  'fn m(self: C, x: Int) -> Int: x',
];

it.each([
  ['c(1, 2)', "'c' takes 1 argument, found 2."],
  ['c.m(1, 2)', "'m' takes 1 argument, found 2."],
  ['c()', "'c' takes 1 argument, found 0."],
  ['c(1) { 2 }', "'c' takes no trailing lambda: its last parameter isn't a function (§6.5)."],
])('names the callee of %s as written, its receiver no argument', (call, message) => {
  expect(messagesOf([...callable, `fn a(c: C) -> Int: ${call}`].join('\n'))).toEqual([message]);
});

// The receiver's type tells overloads apart, so 5002 lists it, a method's and a callable struct's
// alike (the lead's ruling on P27; the rest of Q245).
it.each([
  ['c(true)', "No 'c' takes (C, Bool)."],
  ['c.m(true)', "No 'm' takes (C, Bool)."],
])('lists the receiver where no overload takes %s', (call, message) => {
  const overloads = [
    ...callable,
    'fn op_call(self: C, x: String) -> Int: 1',
    'fn m(self: C, x: String) -> Int: 1',
  ];
  expect(messagesOf([...overloads, `fn a(c: C) -> Int: ${call}`].join('\n'))).toEqual([message]);
});

it('names a callable struct in a report of its mark', () => {
  const source = [
    'struct C { k: Int }',
    'live fn op_call(self: C, x: Int) -> Int: x',
    'fn a(c: C) -> Int: c(1)',
  ];
  expect(messagesOf(source.join('\n'))).toEqual([
    "'a' calls live 'c'; declare it 'live fn' (§9.1).",
  ]);
});

it('names a member callee in a report of its lends', () => {
  const source = [
    'struct P { f: fn(&Int, &Int) -> Unit }',
    'fn a(p: P):',
    '  let x = 1',
    '  p.f(&x, &x)',
  ];
  expect(messagesOf(source.join('\n'))).toEqual([
    "'f' is passed two places by '&' that may be one, or one a part of the other (§7.3). Pass them in separate calls.",
  ]);
});
