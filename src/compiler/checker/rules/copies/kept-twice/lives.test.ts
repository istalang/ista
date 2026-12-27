/**
 * What the rule forgets of a value nothing reads again (lives.ts) is never a keep still to be
 * found: a holder alive keeps what it holds across the blocks between two keeps, a value dead on
 * one path only, and a name its variable was given before it died.
 */

import { describe, expect, it } from 'vitest';
import { codes, demandsOf, none, orders } from '../copies.test-kit.ts';

const rows = (body: string) =>
  demandsOf(
    `${orders}fn f(row: Array<Int>, c: Bool) -> Array<Array<Int>>:\n${body.replaceAll(/^/gmu, '  ')}\n`,
  );
const twice = { codes: [codes.twice], spanTexts: ['row'] };

describe('a keep known while its holder lives', () => {
  it('is found again past blocks that read neither the holder nor the value', () => {
    expect(
      rows(`let grid: Array<Array<Int>> = []
grid.push(row)
if c: log(1) else: log(2)
for n in [1, 2]: log(n)
grid.push(row)
grid`),
    ).toEqual(twice);
  });

  it('is found where one branch alone made the first', () => {
    expect(
      rows(`let grid: Array<Array<Int>> = []
if c: grid.push(row)
grid.push(row)
grid`),
    ).toEqual(twice);
  });

  it('is found through a variable named after the value, read past the value itself', () => {
    expect(
      rows(`let grid: Array<Array<Int>> = []
let same = row
grid.push(row)
if c: log(1)
grid.push(same)
grid`),
    ).toEqual({ codes: [codes.twice], spanTexts: ['same'] });
  });

  it('is found in a holder kept in another once its own variable is dead', () => {
    expect(
      rows(`let inner = [row]
let grid = [inner]
if c: log(1)
grid[0].push(row)
grid[0]`),
    ).toEqual(twice);
  });

  it('is found in a holder whose own last read gave the part kept into', () => {
    expect(
      demandsOf(`struct Box { rows: Array<Array<Int>> = [] }
fn made() -> Box: Box{}
fn f(row: Array<Int>) -> Int:
  let box = made()
  box.rows.push(row)
  box.rows.push(row)
  0`),
    ).toEqual(twice);
  });
});

describe('a value dead before a second holder keeps it', () => {
  it('is no error in two holders, each written once', () => {
    expect(
      rows(`let first = [row]
if c: log(first.length())
let second = [clone(row)]
second`),
    ).toEqual(none);
  });

  it('is no error for a variable written again each pass', () => {
    expect(
      rows(`let grid: Array<Array<Int>> = []
for n in [1, 2]:
  let made = [n]
  if c: log(n)
  grid.push(made)
grid`),
    ).toEqual(none);
  });
});
