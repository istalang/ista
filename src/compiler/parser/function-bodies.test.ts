/**
 * The bodies a tree holds where an attempt undone had recorded one: the parser notes it, so the
 * parse takes those its nodes reach, as it does after recovery, and the tree holds a body for no
 * function it lacks.
 */

import { describe, expect, it } from 'vitest';
import { strayBodies } from '../syntax/tree/tree.test-kit.ts';
import { parserOf, parseText } from './parse.test-kit.ts';

describe('a body recorded in an attempt', () => {
  it('is noted as let go when the attempt is undone, though nothing is reported', () => {
    const parser = parserOf('fn g(): 1\n');
    const undone = parser.speculate((): undefined => {
      parser.functionDeclaration();
    });
    expect(undone).toBeUndefined();
    expect(parser.diagnostics).toEqual([]);
    expect(parser.bodies.recorded.size).toBe(1);
    expect(parser.letGoOfBodies).toBe(true);
  });

  it('is none let go when the attempt is kept', () => {
    const parser = parserOf('fn g(): 1\n');
    expect(parser.speculate(() => parser.functionDeclaration())).toBeDefined();
    expect(parser.letGoOfBodies).toBe(false);
  });

  it('leaves one body for a function read again after the attempt at it', () => {
    // `a, { … }` is tried as several targets, then read again as an expression.
    const tree = parseText('fn f(c: Bool):\n  if c: a, { fn g(): 1 }\n');
    expect(strayBodies(tree)).toEqual([]);
    expect(tree.bodies.size).toBe(2);
  });
});
