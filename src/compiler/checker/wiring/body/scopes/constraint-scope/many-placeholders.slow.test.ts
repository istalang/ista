/**
 * An array literal of many lambdas with no result type written costs about its length (tracker
 * P81): each lambda is a placeholder told what it is by the join of those judged before it, and
 * that join was taken again over every one of them, for every lambda still waiting, at each step.
 * Held by counting the work checking asks, fits and widenings, never seconds. So does a `??` nested
 * in its right side, each a member of the one scope the outermost opens, cost about its depth.
 *
 * In the slow tier for its process of its own: the count replaces the two modules asked, which the
 * quick tier's shared module graph may have loaded before this file, leaving nothing counted.
 */

import { describe, expect, it, vi } from 'vitest';
import { codesOf } from '../../../../check.test-kit.ts';
import { matchConversion } from '../../../../types/fitting/fit/index.ts';
import { widened } from '../../../../types/parts/widening.ts';

vi.mock(import('../../../../types/fitting/fit/index.ts'), async (importOriginal) => {
  const original = await importOriginal();
  return { ...original, matchConversion: vi.fn(original.matchConversion) };
});
vi.mock(import('../../../../types/parts/widening.ts'), async (importOriginal) => {
  const original = await importOriginal();
  return { ...original, widened: vi.fn(original.widened) };
});

/** `count` lambdas with no result type written, as one array literal's items, and a use of it. */
function lambdas(count: number): string {
  const items = Array.from({ length: count }, (_, index) => `fn(x: Int): x + ${index}`);
  return `const xs = [${items.join(', ')}]\nfn count() -> Int: xs.length()`;
}

/** `??` nested `depth` deep in its right side, each left an optional of a literal union. */
function fallbacks(depth: number): string {
  const nested = Array.from({ length: depth }).reduce<string>(
    (right) => `(maybe() ?? ${right})`,
    'level()',
  );
  return `fn level() -> "low" | "high": "low"\nfn maybe() -> ("low" | "high")?: none\nfn read() -> "low" | "high":\n  const picked = ${nested}\n  picked`;
}

/** The codes checking `text` reports, and the fits and widenings it asks. */
function checked(text: string): { readonly codes: readonly number[]; readonly work: number } {
  const counted = [vi.mocked(matchConversion), vi.mocked(widened)];
  for (const each of counted) {
    each.mockClear();
  }
  const codes = codesOf(text);
  return { codes, work: counted.reduce((work, each) => work + each.mock.calls.length, 0) };
}

describe('an array literal of many lambdas', () => {
  it('asks under 6 times the work at 200 lambdas that it asks at 50', () => {
    const few = checked(lambdas(50));
    const many = checked(lambdas(200));
    expect([few.codes, many.codes]).toEqual([[], []]);
    expect(many.work).toBeLessThan(6 * few.work);
  });
});

describe('a `??` nested in its right side', () => {
  it('asks under 3 times the work 20 deep that it asks 10 deep', () => {
    const few = checked(fallbacks(10));
    const many = checked(fallbacks(20));
    expect([few.codes, many.codes]).toEqual([[], []]);
    expect(many.work).toBeLessThan(3 * few.work);
  });
});
