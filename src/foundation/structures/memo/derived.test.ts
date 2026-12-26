/**
 * Data derived from an object that changes in place (memo/derived.ts): kept per kind, forgotten
 * together.
 */

import { describe, expect, it } from 'vitest';
import { derived, forgetDerived } from './derived.ts';

describe('what is derived from an object', () => {
  const depths = derived<number>();
  const texts = derived<string>();

  it('is kept per kind', () => {
    const value = {};
    depths.set(value, 3);
    expect([depths.get(value), texts.has(value)]).toEqual([3, false]);
  });

  it('is forgotten of every kind once the object changed, and of no other object', () => {
    const [changed, other] = [{}, {}];
    depths.set(changed, 3);
    texts.set(changed, 'three');
    depths.set(other, 1);
    forgetDerived(changed);
    expect([depths.get(changed), texts.get(changed), depths.get(other)]).toEqual([
      undefined,
      undefined,
      1,
    ]);
  });
});
