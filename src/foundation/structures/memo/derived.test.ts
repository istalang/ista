/**
 * Data derived from an object that changes in place (memo/derived.ts): kept per kind, forgotten
 * together.
 */

import { describe, expect, it } from 'vitest';
import { Derived, forgetDerived } from './derived.ts';

describe('what is derived from an object', () => {
  it('is kept per kind', () => {
    const depths = new Derived<number>();
    const texts = new Derived<string>();
    const value = {};
    depths.set(value, 3);
    expect(depths.get(value)).toBe(3);
    expect(depths.has(value)).toBe(true);
    expect(texts.get(value)).toBeUndefined();
    expect(texts.has(value)).toBe(false);
  });

  it('is forgotten of every kind once the object changed, and of no other object', () => {
    const depths = new Derived<number>();
    const texts = new Derived<string>();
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

  it('loses one kind alone where the others stay true', () => {
    const depths = new Derived<number>();
    const texts = new Derived<string>();
    const value = {};
    depths.set(value, 3);
    texts.set(value, 'three');
    depths.delete(value);
    expect([depths.has(value), texts.get(value)]).toEqual([false, 'three']);
  });
});
