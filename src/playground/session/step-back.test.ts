/**
 * Step back from a place no step came to (docs/arch/playground.md, Stepping): the session's own,
 * which is where a step over would have come from. Said of every place of a run that a step over
 * comes to, over programs drawn at random: back from it, then over, is the place again.
 *
 */

import fc from 'fast-check';
import { afterEach, expect, it } from 'vitest';
import { longTestTimeout } from '../../../test/timeouts.ts';
import type { Place } from '../protocol/seen/place.ts';
import { closedAfterEach } from './record/statement-record.test-kit.ts';
import { steppedProgram } from './stepped-programs.test-kit.ts';
import { session } from './stepping.test-kit.ts';

const testing = closedAfterEach(afterEach);

const named = (place: Place | undefined): string =>
  place === undefined ? 'nowhere' : `${place.moment}:${place.step ?? ''}`;

/** The run of `text` to its end, and every place of it, a library's too with `libraries`. */
async function placesRan(text: string, libraries: boolean) {
  const tested = session(testing, text);
  await tested.startMain();
  await tested.ended();
  return { tested, places: await tested.everyPlace(libraries) };
}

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
        const { tested, places } = await placesRan(text, libraries);
        const cameTo = new Set<string>();
        for (const { place, of } of places) {
          // biome-ignore lint/performance/noAwaitInLoops: one session answers each in turn.
          const over = await tested.step('over', of, place, libraries);
          if (over.place !== undefined && named(over.place) !== named(place)) {
            cameTo.add(named(over.place));
          }
        }
        const missed: string[] = [];
        for (const { place, of } of places.filter((each) => cameTo.has(named(each.place)))) {
          // biome-ignore lint/performance/noAwaitInLoops: one session answers each in turn.
          const back = await tested.step('back', of, place, libraries);
          const again = await tested.step('over', of, back.place, libraries);
          if (named(again.place) !== named(place)) {
            missed.push(`${named(place)} back ${named(back.place)} over ${named(again.place)}`);
          }
        }
        expect(missed).toEqual([]);
        tested.close();
      }),
      { numRuns: 20 },
    );
  },
);
