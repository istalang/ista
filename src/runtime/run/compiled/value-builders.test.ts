/**
 * Compiled code's composites are born held by the register they land in (proposal 25B, rule 3),
 * unless the code says none, so no hold follows a construction; and a builder spends fuel for what
 * only the run knows of a value (§14, *Budgets*).
 */

import { describe, expect, it } from 'vitest';
import { arrayValue, holdersOf } from '../../../definition/values/builders.ts';
import { valueSemanticsOf } from '../../../definition/values/equality.ts';
import { recordUnits } from '../../../foundation/language/fuel-units.ts';
import type { Lifetimes } from '../holders/lifetimes/index.ts';
import { ValueBuilders } from './value-builders.ts';

const spent: number[] = [];
const lifetimes = {
  spend: (units: number) => {
    spent.push(units);
  },
} as Lifetimes;
const builders = new ValueBuilders(lifetimes, valueSemanticsOf([]), [], () => 0);

describe("compiled code's builders", () => {
  const builtWith = (counted?: boolean) => [
    builders.tuple([], counted),
    builders.struct(0, [], counted),
    builders.variant(0, 0, [], counted),
    builders.array([], counted),
    builders.closure(0, [], counted),
    builders.closure(0, [], counted, 1),
    builders.mapOf([], counted),
  ];

  it('make a value held once by default', () => {
    expect(builtWith().map((each) => holdersOf(each as object))).toEqual(builtWith().map(() => 1));
  });

  it('make a value held by none where its register is not counted', () => {
    expect(builtWith(false).map((each) => holdersOf(each as object))).toEqual(
      builtWith(false).map(() => 0),
    );
  });

  it('spend a unit per item a spread copies; a map takes its entries at their own price', () => {
    spent.length = 0;
    builders.items(arrayValue([1, 2, 3], 1), false);
    builders.items(arrayValue([], 1), false);
    expect(spent).toEqual([3, 0]);
  });

  it('spend for a value put into a union where the run reads its placement', () => {
    spent.length = 0;
    builders.intoUnion(1, { kind: 'itself' }, undefined);
    builders.intoUnion(1, { kind: 'member', variant: 0 }, 0);
    expect(spent).toEqual([recordUnits + 1]);
  });
});
