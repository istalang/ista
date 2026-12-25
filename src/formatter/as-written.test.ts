/**
 * Constructs the formatter prints as written: one table, a row a construct, each text being its own
 * canonical form. A construct whose text formatting changes is tested beside its printer's rule.
 */

import { expect, it } from 'vitest';
import { lines } from './format.test-kit.ts';
import { formatText } from './format.ts';

it.each([
  [
    '`is not` (§11.3), parenthesized as `is` would be',
    lines(
      'fn f(x: Int?, y: Bool) -> Bool:',
      '  if x is not None and not y: x is not 1',
      '  else: (x is not None) == y',
    ),
  ],
  [
    'context constants (§7.1), with or without a type',
    lines(
      'ista const verdicts = Inbox.create<Verdict>()',
      'ista const spent: Shared<Int> = new Shared{value: 0}',
    ),
  ],
  [
    'associated types bounded to members and declared by extern structs (§17.2, §8.2)',
    lines(
      'trait Awaits<T>:',
      '  type Mode in Persistence',
      '  Self.Mode fn wait(self: Self)',
      '',
      'extern shared struct Ticket<K in Persistence> { type Mode = K }',
    ),
  ],
  [
    'an unmarked async head (§9.2), its implicit mark left out and its comments kept',
    lines(
      '# comment',
      'async fn f(): 1 # after',
      'async fn g(',
      '  # before',
      '  x: Int',
      '):',
      '  x',
      '',
      'async fn Box.of() -> Box: Box{}',
      'trait Fetches { async fn fetch(self: Self) -> Int }',
    ),
  ],
  [
    'parameter patterns (proposal 5 §5)',
    lines(
      'fn norm(Point{x, y}) -> Float: x + y',
      'fn length(Point{x, y} as self) -> Float: x + y',
      'fn area(struct{w, h}: Rect) -> Int: w * h',
      'fn perim({w, h}: Rect) -> Int: 2 * (w + h)',
      'fn sum((a, b): (Int, Int)) -> Int: a + b',
      'fn run():',
      '  const xs = ps.map(fn({data, ctx}): data + ctx)',
      '  xs',
    ),
  ],
  [
    "a struct's spread of a type's fields (§5.2), in braces when they fit a compressed line",
    lines(
      'struct Using<S: {}> { ...S }',
      '',
      'struct Tagged<S: {}> { tag: String, ...S }',
      '',
      'struct Long<S: {}>:',
      '  # The fields a caller gives.',
      '  ...S',
      '  firstFieldWithALongName: String',
      '  secondFieldWithALongName: Int',
    ),
  ],
  [
    'a getter (§5.2), generic and marked',
    lines('live fn get first<T>(self: Box<T>) -> T: self.items[0]'),
  ],
  ['a getter with a named mark', lines('M fn get first<M in Persistence>(self: Box) -> Int: 1')],
  ['a getter named get', lines('fn get get(self: Box) -> Int: self.n')],
  ['a function named get', lines('fn get(self: Box) -> Int: self.n')],
  [
    'a getter whose head breaks, `get` kept',
    lines(
      'fn get summary(self: Box) -> String:',
      '  `${self.first} and ${self.second} and ${self.third} and ${self.fourth} and ${self.fifth}`',
    ),
  ],
  [
    'parameter words and `confined` (§6.1, §6.4, §9), in canonical order',
    lines(
      'fn f(mut xs: Array<Int>, esc o: Order, r: R) -> Int: 1',
      'fn h(mut esc Point{x, y}) -> Int: x',
      'fn g(f: fn(mut A, esc T) -> A, h: Fn<(mut esc A,), Unit>): ()',
      'fn run(): const total = xs.reduce(0, fn(mut acc, x): acc + x)',
      'confined extern fn push<T>(self: &Array<T>, esc item: T)',
      'trait Sized { confined fn size(self: Self) -> Int }',
    ),
  ],
])('prints %s as written', (_construct, text) => {
  expect(formatText(text)).toBe(text);
});
