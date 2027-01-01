/**
 * Step back from a place no step came to (docs/arch/playground.md, Stepping): the session's own,
 * which is where a step over would have come from. Said of every place of a run that a step over
 * comes to, over programs drawn at random: back from it, then over, is the place again.
 */

import fc from 'fast-check';
import { afterEach, expect, it } from 'vitest';
import { longTestTimeout } from '../../../test/timeouts.ts';
import { streamOf } from '../protocol/ran-by.ts';
import { closedAfterEach } from './record/statement-record.test-kit.ts';
import { a, main, placeNamed, ranOut } from './stepping.test-kit.ts';
import { nested, steppedProgram } from './stepping-programs.test-kit.ts';

const testing = closedAfterEach(afterEach);

it.each([
  { shown: "the program's own code", libraries: false },
  { shown: 'every path', libraries: true },
])(
  'goes back to where a step over would have come from, with $shown shown',
  {
    timeout: longTestTimeout,
  },
  async ({ libraries }) => {
    await fc.assert(
      fc.asyncProperty(steppedProgram, async (text) => {
        const { tested, places } = await ranOut(testing, text, libraries);
        const cameTo = new Set<string>();
        for (const { place, of } of places) {
          // biome-ignore lint/performance/noAwaitInLoops: one session answers each in turn.
          const over = await tested.step('over', of, place, libraries);
          if (over.place !== undefined && placeNamed(over.place) !== placeNamed(place)) {
            cameTo.add(placeNamed(over.place));
          }
        }
        const missed: string[] = [];
        for (const { place, of } of places.filter((each) => cameTo.has(placeNamed(each.place)))) {
          // biome-ignore lint/performance/noAwaitInLoops: one session answers each in turn.
          const back = await tested.step('back', of, place, libraries);
          const again = await tested.step('over', of, back.place, libraries);
          if (placeNamed(again.place) !== placeNamed(place)) {
            missed.push(
              `${placeNamed(place)} back ${placeNamed(back.place)} over ${placeNamed(again.place)}`,
            );
          }
        }
        expect(missed).toEqual([]);
        tested.close();
      }),
      { numRuns: 20 },
    );
  },
);

/** The line of `nested` that begins the context `a`. */
const beginsA = 19;

it("goes from a context's first place to the line that began it, in the lane that did", async () => {
  const { tested, places } = await ranOut(testing, nested);
  const first = places.find(({ of }) => streamOf(of) === streamOf(a));
  expect(first).toBeDefined();
  const back = await tested.step('back', a, first?.place);
  expect(await tested.lineAt(back.place)).toBe(`${beginsA}`);
  expect(tested.view.get().moments[back.place?.moment ?? -1]?.stream).toBe(streamOf(main));
});
