/**
 * Where a question's answer is kept: found by the members of the rules a question reads, so a copy
 * of a checker's rules is asked the checker's questions, and rules judging one their own way none.
 */

import { describe, expect, it } from 'vitest';
import { noAnswer } from '../type/answers.ts';
import type { AlgebraRules } from './algebra-rules.ts';
import { algebraTables, isEmpty } from './questions.ts';
import { universe } from './universe.test-kit.ts';

describe('the answers kept for registered rules', () => {
  const { rules, named } = universe();
  // Rules of their own, so what is registered here answers no other test's.
  const own: AlgebraRules = { ...rules, partsOf: (type) => rules.partsOf(type) };
  let kept = 0;
  algebraTables(own, ({ compute }) => ({
    get: (key, context) => {
      kept += 1;
      return compute(key, context);
    },
  }));
  const asked = (asking: AlgebraRules) => {
    const before = kept;
    isEmpty(named('Int'), asking);
    return kept - before;
  };

  it('answer the rules registered', () => {
    expect(asked(own)).toBe(1);
  });

  it('answer a copy of them, whatever else it holds', () => {
    expect(asked({ ...own })).toBe(1);
    expect(asked({ ...own, exact: () => true } as AlgebraRules)).toBe(1);
  });

  it('answer no rules judging a member their own way', () => {
    expect(asked({ ...own, traitImplies: () => noAnswer })).toBe(0);
    expect(asked(rules)).toBe(0);
  });
});
