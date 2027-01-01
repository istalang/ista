/**
 * The places of the shop's record with the shop's own code alone shown (`places`, and the line a
 * page shows each on): a run most of whose stops are inside the library, its transaction a job
 * the library delegates, whose function is the library's and returns on the library's own line.
 * None of them stands on a line of the library: a stop inside it stands on the shop's line that
 * called it, and one no line of the shop's called is no place, so the job's return is none.
 * And no move from one of them, by a button or the timeline's arrows, shows what the place did
 * with nothing run between (`movesShowingNothing`).
 *
 * Slow: the library is a hundred modules to build, and each place is stepped from five ways, a
 * step back looking over the places before it. So it runs in slices, the
 * `shop-places-<n>.sweep.test.ts` beside it (test/slices.ts), each moving from its share of the
 * places; the lines are the first slice's alone.
 */

import {
  isOfLibrary,
  linesStoppedOn,
  ownCodeShown,
  type Place,
  type RecordedStep,
  siteStoodOn,
} from '@istalang/ista/playground';
import { placesShown } from 'ista-playground/view/history/place-shown.test-kit';
import {
  movesShowingNothing,
  pageStepped,
} from 'ista-playground/view/pace/controls/steps-walked.test-kit';
import { exampleBuild } from 'ista-playground/web/page-program';
import { exampleStarted } from 'ista-playground/web/testing/example-started.test-kit';
import { expect, it } from 'vitest';
import { sliceOf } from '../../../test/slices.ts';
import { longTestTimeout } from '../../../test/timeouts.ts';
import { hosts } from './hosts.ts';
import { shop } from './shop-example.ts';

/** The shop run to its end, and the places of its record, its own code alone shown. */
async function shopPlaces() {
  const build = exampleBuild(shop);
  if (build.kind !== 'built') {
    throw new Error('The shop did not build.');
  }
  const session = await exampleStarted(build, hosts, { patience: longTestTimeout });
  if ((await session.ended()).starts.get('main')?.state !== 'returned') {
    throw new Error("The shop's main did not return.");
  }
  const { stretches } = await session.done({ kind: 'places', after: -1, paths: ownCodeShown });
  return { session, every: stretches.flatMap((stretch) => stretch.places) };
}

/** Registers the slice that the test file `file` is. */
export function shopPlacesSlice(file: string): void {
  const slice = sliceOf(file);

  if (slice.index === 0) {
    it("stands on a line of the shop's own at every place of its record, the library's hidden", {
      timeout: longTestTimeout,
    }, async () => {
      const { session, every } = await shopPlaces();
      const { moments } = session.view.get();
      const read = new Map<string, readonly RecordedStep[]>();
      const stepsOf = async (stream: string) => {
        const steps =
          read.get(stream) ??
          (await session.done({ kind: 'steps', stream, from: 0, to: 1_000_000 })).steps;
        read.set(stream, steps);
        return steps;
      };
      /** The line `place` is shown on, as the page reads it (frame/code/code-looked.ts). */
      const lineOf = async (place: Place) => {
        const moment = moments[place.moment];
        const steps = await stepsOf(moment?.stream ?? '');
        const upTo = place.step ?? moment?.step ?? -1;
        const ran = steps.filter(({ step }) => step <= upTo);
        const site =
          place.step === undefined && moment !== undefined
            ? linesStoppedOn(ran, ownCodeShown)(moment)
            : siteStoodOn(ran);
        return {
          stream: moment?.stream,
          kind: place.step === undefined ? moment?.what.kind : 'stand',
          site,
        };
      };
      const places = await Promise.all(every.map((place) => lineOf(place)));
      const hidden = places.filter(({ site }) => site === undefined || isOfLibrary(site.module));
      expect(hidden).toEqual([]);
      // Each kind of place is among them: a stand, a wait inside the library, what was answered.
      expect(new Set(places.map(({ kind }) => kind))).toEqual(
        new Set(['stand', 'saved', 'awaited', 'answered', 'returned']),
      );
      // The transaction's job returns inside the library, which delegated it: no place of any job is a return.
      const jobs = places.filter(({ stream }) => stream?.startsWith('job:'));
      expect(jobs.length).toBeGreaterThan(0);
      expect(jobs.filter(({ kind }) => kind === 'returned')).toEqual([]);
    });
  }

  it('moves nowhere that shows what the place left did, from any place of its slice', {
    timeout: longTestTimeout,
  }, async () => {
    const { session, every } = await shopPlaces();
    const page = pageStepped(session.view, ownCodeShown);
    const shown = placesShown(session, ownCodeShown);
    expect(await movesShowingNothing(page, every, shown, slice.of(every))).toEqual([]);
  });
}
