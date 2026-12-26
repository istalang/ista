import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { sampledByChapter, sampleOf, sweptByNight } from './sample.ts';

const names = fc.uniqueArray(fc.string({ minLength: 1 }), { minLength: 1 });

describe('a sample of a group of files', () => {
  it('takes a quarter of the names, rounded up, so one at least, of their own', () => {
    fc.assert(
      fc.property(names, (group) => {
        const sample = sampleOf(group);
        expect(sample.size).toBe(Math.ceil(group.length / 4));
        expect([...sample].every((name) => group.includes(name))).toBe(true);
      }),
    );
  });

  it('takes the same names whatever order they come in', () => {
    fc.assert(
      fc.property(names, fc.nat(), (group, seed) => {
        const [shuffled = group] = fc.sample(
          fc.shuffledSubarray(group, { minLength: group.length }),
          { seed, numRuns: 1 },
        );
        expect(sampleOf(shuffled)).toEqual(sampleOf(group));
      }),
    );
  });
});

describe("each chapter's sample of the tree's files", () => {
  it('keeps every chapter, each by its own sample, in the order the files come', () => {
    const chapters = ['02-a', '03-b', '04-c'];
    const files = chapters.flatMap((chapter, at) =>
      Array.from({ length: 1 + at * 5 }, (_, each) => ({
        name: `${chapter}/f${String(each)}.ista`,
      })),
    );
    const sampled = sampledByChapter(files);
    for (const chapter of chapters) {
      const own = files
        .filter(({ name }) => name.startsWith(`${chapter}/`))
        .map(({ name }) => name);
      expect(
        sampled.filter(({ name }) => name.startsWith(`${chapter}/`)).map(({ name }) => name),
      ).toEqual(own.filter((name) => sampleOf(own).has(name)));
    }
    expect(sampled).toEqual(files.filter((file) => sampled.includes(file)));
  });
});

describe('a list gone over whole by night', () => {
  const oneIn = fc.integer({ min: 1, max: 8 });
  const same = (name: string) => name;

  /** Whether a day's piece of `group` picks an item, which a list of any size but a small one does. */
  const picksSome = (group: readonly string[], share: number) => {
    try {
      return sweptByNight(group, same, share, false).length > 0;
    } catch {
      return false;
    }
  };

  it('refuses a list of which a day would check nothing', () => {
    expect(() => sweptByNight(['a'], same, 1_000_000, false)).toThrow('a day would check nothing');
    expect(sweptByNight([], same, 4, false)).toEqual([[]]);
  });

  it('picks an item for the day by its own name, whatever comes with it', () => {
    fc.assert(
      fc.property(names, names, oneIn, (group, added, share) => {
        fc.pre(picksSome(group, share));
        const [alone = []] = sweptByNight(group, same, share, false);
        const [among = []] = sweptByNight([...new Set([...group, ...added])], same, share, false);
        expect(among.filter((name) => group.includes(name))).toEqual(alone);
      }),
    );
  });

  it("is every item once by night, the day's piece first", () => {
    fc.assert(
      fc.property(names, oneIn, (group, share) => {
        fc.pre(picksSome(group, share));
        const [byDay = [], ...rest] = sweptByNight(group, same, share, true);
        expect(byDay).toEqual(sweptByNight(group, same, share, false)[0]);
        expect([byDay, ...rest].flat().toSorted()).toEqual(group.toSorted());
        expect(rest.every((piece) => piece.length <= Math.max(1, byDay.length))).toBe(true);
      }),
    );
  });
});
