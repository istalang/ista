/**
 * What a literal offers with the cursor before an item already written there, apart from it or
 * ahead of it on its line: in braces that item's field counts as given, however far the cursor
 * stands from it; in an indented value the entry at the cursor is the one being written, so its
 * field is offered again.
 */

import { expect, it } from 'vitest';
import { completionNamesAt } from '../language-service.test-kit.ts';

const struct = [
  'struct P { first: Int, second: String, third: Int = 3 }',
  'fn main():',
  '    a = 1',
  '    b = P{first: 1, second: "s"}',
];
const names = (...lines: readonly string[]) => completionNamesAt(...struct, ...lines);

it.each([
  ['right before it', '    x = P{‸first: a}'],
  ['a space before it', '    x = P{‸ first: a}'],
  ['in a literal not closed', '    x = P{‸ first: a'],
  ['on the line above it, after a space', '    x = P{\n        ‸ first: a\n    }'],
])('counts the next item’s field as given, the cursor %s', (_, literal) => {
  expect(names(literal)).toEqual(['second', 'third']);
});

it('counts the field after a comma and a space as given', () => {
  expect(names('    x = P{first: a, ‸ second: "s"}')).toEqual(['third']);
});

it('counts an annotation’s written field as given, a space before it', () => {
  const lines = ['@annotation', 'struct M { note: Int = 0, name: String = "" }'];
  expect(completionNamesAt(...lines, '@M{‸ note: 1}', 'struct S {}')).toEqual(['name']);
});

it('offers an indented entry’s own field again, the cursor at its start', () => {
  expect(names('    x = P:', '        ‸first: 1')).toEqual(
    expect.arrayContaining(['first', 'second', 'third', 'for']),
  );
  expect(names('    x = P:', '        first: 1', '        ‸second: "s"')).toEqual([
    'second',
    'third',
    'for',
  ]);
  expect(
    names('    x = P:', '        ‸first: 1', '        second: "s"', '        third: 2'),
  ).toEqual(['first']);
});

it('offers an indented value’s fields on the line after an item its form leaves out', () => {
  const left = ['second', 'third', 'for'];
  expect(names('    x = P:', '        - 1', '        ‸')).toEqual(['first', ...left]);
  expect(names('    x = P:', '        first: 1', '        - 2', '        ‸')).toEqual(left);
});
