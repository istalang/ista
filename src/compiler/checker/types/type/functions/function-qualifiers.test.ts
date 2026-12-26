/**
 * `isFnDefault` restates the defaults the prelude's `Fn` declares (function-qualifiers.ts), which a
 * written `Fn<…>` takes.
 */

import { assert, describe, expect, it } from 'vitest';
import { checkedParameters } from '../../../check.test-kit.ts';
import { isFnDefault } from './function-qualifiers.ts';

/** The type of the one parameter of a function whose parameter is written `written`. */
const parameterType = (written: string) =>
  checkedParameters(`fn f(g: ${written}):\n  ()\n`).types[0];

describe('isFnDefault', () => {
  it("holds of the kind and Send slots a written Fn<…> takes from the prelude's declaration", () => {
    const type = parameterType('Fn<(), Int>');
    assert(type?.kind === 'function');
    expect([isFnDefault('mark', type.mark), isFnDefault('send', type.send)]).toEqual([true, true]);
  });
});
