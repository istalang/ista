/** Where a slash stands decides what it is (§3.1), and printing moves it. Reparse the printed text
 * and compare its syntax with the original. */
import { expect, it } from 'vitest';
import { roundTripOf } from './format.test-kit.ts';

it.each([
  'a < B > /x/',
  '(value<Int>) / x',
  'f() > /x/',
  'xs[12 /\n3]',
  '[12\n  /3/]',
  '[\n  / ss/.test(a)\n  / tt/.test(b)\n]',
  '0..10 by (/x/.pattern.length())',
  '`${12 /\n3}`',
  '{\n  a\n  /b/\n}',
])('preserves slash syntax when formatting %s', (expression) => {
  const { formatted, actual, expected } = roundTripOf(`fn main(): ${expression}\n`);
  expect(formatted).not.toBe('');
  expect(actual).toEqual(expected);
});

/** First on its line a slash opens a regex, with a space after it too, so a statement opening
 * with one, after a `;` here, prints on a line of its own as it is. */
it.each([
  'x; / b/.test("a")',
  'x += 1; / b/.test("a")',
  'return x; / b/',
  `{ ${'y'.repeat(60)}; / ${'z'.repeat(60)}/ }`,
])('keeps a regex opening with a space when a statement takes its own line: %s', (statements) => {
  const { actual, expected } = roundTripOf(`fn main():\n  ${statements}\n`);
  expect(actual).toEqual(expected);
});
