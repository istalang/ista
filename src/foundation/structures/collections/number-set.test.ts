import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { NumberSet } from './number-set.ts';

type Step =
  | { readonly kind: 'add' | 'delete'; readonly at: number; readonly number: number }
  | { readonly kind: 'addAll' | 'without' | 'within'; readonly at: number; readonly other: number };

// Numbers past a word, and enough of them that a set grows from a list into bits.
const anyNumber = fc.oneof(fc.integer({ min: 0, max: 12 }), fc.integer({ min: 0, max: 200 }));
const anySet = fc.integer({ min: 0, max: 2 });
const anyStep: fc.Arbitrary<Step> = fc.oneof(
  fc.record({ kind: fc.constantFrom('add', 'delete'), at: anySet, number: anyNumber }),
  fc.record({ kind: fc.constantFrom('addAll', 'without', 'within'), at: anySet, other: anySet }),
);

const ascending = (numbers: Iterable<number>) =>
  [...numbers].sort((first, second) => first - second);

/** Takes `step` on `sets` and on `models`, the same sets as `Set`s. */
function take(step: Step, sets: NumberSet[], models: Set<number>[]): void {
  const [set, model] = [sets[step.at] as NumberSet, models[step.at] as Set<number>];
  if ('number' in step) {
    set[step.kind](step.number);
    model[step.kind](step.number);
    return;
  }
  const [other, otherModel] = [sets[step.other] as NumberSet, models[step.other] as Set<number>];
  if (step.kind === 'addAll') {
    set.addAll(other);
    models[step.at] = new Set([...model, ...otherModel]);
  } else {
    const kept = step.kind === 'within';
    sets[step.at] = set[step.kind](other);
    models[step.at] = new Set([...model].filter((number) => otherModel.has(number) === kept));
  }
}

describe('NumberSet', () => {
  it('holds what a set of numbers would, a few or many, whatever the steps', () => {
    fc.assert(
      fc.property(fc.array(anyStep, { maxLength: 120 }), (steps) => {
        const sets = [new NumberSet(), new NumberSet(), new NumberSet()];
        const models = [new Set<number>(), new Set<number>(), new Set<number>()];
        for (const step of steps) {
          take(step, sets, models);
          for (const [at, set] of sets.entries()) {
            const model = models[at] as Set<number>;
            expect(set.values()).toEqual(ascending(model));
            expect([set.size(), set.isEmpty()]).toEqual([model.size, model.size === 0]);
            expect(set.clone().values()).toEqual(set.values());
            expect(sets.map((each) => set.intersects(each))).toEqual(
              models.map((each) => [...model].some((number) => each.has(number))),
            );
            expect(ascending(model).every((number) => set.has(number))).toBe(true);
          }
        }
      }),
    );
  });

  it('leaves the set it was copied from, or taken of, as it was', () => {
    const few = new NumberSet([1, 2]);
    const copy = few.clone();
    copy.add(3);
    few.without(new NumberSet([1])).add(9);
    expect(few.values()).toEqual([1, 2]);
    const many = new NumberSet(Array.from({ length: 40 }, (_, index) => index));
    many.clone().delete(5);
    many.within(few).add(30);
    expect(many.size()).toBe(40);
  });
});
