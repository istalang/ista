/**
 * The record of bodies under speculation: an attempt undone takes back what it recorded, so the
 * record of a parse holds a body for no function the attempt alone made.
 */

import { describe, expect, it } from 'vitest';
import type { FunctionDeclaration } from '../syntax/declarations/functions.ts';
import type { Block } from '../syntax/statements/index.ts';
import { FunctionBodies } from './function-bodies.ts';
import { bodiesHeldBy } from './incremental/held-bodies.ts';
import { parseAs, parseText } from './parse.test-kit.ts';

/** A function and its body, as a parse of `fn name(): 1` makes them. */
function parsed(name: string): readonly [FunctionDeclaration, Block] {
  const [only] = parseText(`fn ${name}(): 1\n`).bodies;
  if (only === undefined) {
    throw new Error(`${name} has no body.`);
  }
  return only;
}

describe('an attempt undone', () => {
  it('takes back the body of a function parsed twice, once in the attempt', () => {
    // `a, { … }` is tried as several targets, then read again as an expression.
    const { node, bodies } = parseAs('module', 'fn f(c: Bool):\n  if c: a, { fn g(): 1 }\n');
    expect(new Set([...bodies.keys()].map(({ name }) => name.text))).toEqual(new Set(['f', 'g']));
    expect(bodies.size).toBe(2);
    expect(bodiesHeldBy([node], bodies).size).toBe(bodies.size);
  });

  it('takes back what it added and what it moved, an attempt kept inside it too', () => {
    const [first, firstBody] = parsed('first');
    const [second, secondBody] = parsed('second');
    const [third, thirdBody] = parsed('third');
    const bodies = new FunctionBodies();
    bodies.add(first, firstBody);
    const outer = bodies.mark();
    bodies.move(first, second);
    const inner = bodies.mark();
    bodies.add(third, thirdBody);
    bodies.settle(inner, true);
    expect([...bodies.recorded]).toEqual([
      [second, firstBody],
      [third, thirdBody],
    ]);
    bodies.settle(outer, false);
    expect([...bodies.recorded]).toEqual([[first, firstBody]]);
    bodies.add(second, secondBody);
    expect(bodies.recorded.size).toBe(2);
  });

  it('leaves what an attempt kept', () => {
    const [first, body] = parsed('first');
    const bodies = new FunctionBodies();
    const mark = bodies.mark();
    bodies.add(first, body);
    bodies.settle(mark, true);
    expect([...bodies.recorded]).toEqual([[first, body]]);
  });
});
