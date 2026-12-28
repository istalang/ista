/**
 * A type parameter in a pattern: its test is judged at each instantiation (§11.3, §8.3), so
 * completion offers it wherever it is in scope and the value's type doesn't rule it out, by the
 * one judge checking reads, whatever the value's type: an `any` type, an optional or a union of
 * one, or none. A type the value never holds stays out beside it, so a rule loosened to offer the
 * parameter by offering everything fails here.
 */

import { describe, expect, it } from 'vitest';
import { labelsAt } from './pattern.test-kit.ts';

const declared = [
  'trait Named { fn name(self: Self) -> Int }',
  'trait Goes { fn goes(self: Self) -> Int }',
  'struct Car { v: Int }',
  'fn name(self: Car) -> Int: 1',
  'struct Rock { v: Int }',
  'struct Holding<T> { v: Int }',
  '',
];
const offered = (...lines: readonly string[]) => labelsAt(...declared, ...lines);

describe('a pattern place, a type parameter in scope', () => {
  it.each([
    ['an `is` test', ['fn f<T>(x: any(Named)) -> Bool: x is ‸']],
    ['an `is not` test', ['fn f<T>(x: any(Named)) -> Bool: x is not ‸']],
    ['a case', ['fn f<T>(x: any(Named)) -> Int:', '  match x:', '    case ‸']],
    ['a parameter meeting the traits', ['fn f<T: Named>(x: any(Named)) -> Bool: x is ‸']],
    ['a parameter meeting another trait', ['fn f<T: Goes>(x: any(Named)) -> Bool: x is ‸']],
    ["a parameter of the receiver's", ['fn f<T>(self: Holding<T>, x: any(Named)) -> Bool: x is ‸']],
    [
      'an `any` value inside a variant',
      ['fn f<T>(x: Result<any(Named), String>) -> Int:', '  match x:', '    case Ok(‸'],
    ],
  ])('offers the parameter at %s, and no type the value never holds', (_, lines) => {
    const labels = offered(...lines);
    expect(labels).toEqual(expect.arrayContaining(['T', 'Car']));
    expect(labels).not.toContain('Rock');
  });

  it.each([
    'fn f<T>(x: any(Named)?) -> Bool: x is ‸',
    'fn f<T>(x: any(Named) | String) -> Bool: x is ‸',
    'fn f<T>(x: Int) -> Bool: x is ‸',
    'fn f<T>(x: Int | String) -> Bool: x is ‸',
  ])('offers the parameter against a value no bare `any` type lays out: %s', (line) => {
    const labels = offered(line);
    expect(labels).toContain('T');
    expect(labels).not.toContain('Rock');
  });

  it('offers a concrete type against a value of a type parameter', () => {
    expect(offered('fn f<T>(x: T) -> Bool: x is ‸')).toEqual(
      expect.arrayContaining(['Car', 'Int']),
    );
  });

  it.each([
    'fn f<T>(x: any(Named)?) -> Bool: x is ‸',
    'fn f<T>(x: any(Named) | String) -> Bool: x is ‸',
    'fn f<T>(x: Int) -> Bool: x is ‸',
    'fn f<T>(x: Int | String) -> Bool: x is ‸',
    'fn f<T, V>(x: V) -> Bool: x is ‸',
  ])('offers the parameter against a value of any other type: %s', (line) => {
    const labels = offered(line);
    expect(labels).toContain('T');
    expect(labels).not.toContain('Rock');
  });

  it("leaves out a parameter the value's type rules out, and one not in scope", () => {
    expect(offered('fn f<T in Rock | String>(x: any(Named)) -> Bool: x is ‸')).not.toContain('T');
    expect(offered('fn f<T>(x: any(Named) - T) -> Bool: x is ‸')).not.toContain('T');
    expect(offered('fn f(x: any(Named)) -> Bool: x is ‸')).not.toContain('T');
  });
});
