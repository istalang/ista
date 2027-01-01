/**
 * The steps back over the examples' runs (ista-playground's steps-taken.ts and stepping.ts): each
 * example played to its end as a person plays it, then from every place of it and by every step
 * forward, that step then Step back is the place it began, its context selected; and from every
 * place, Step back into stands where a step out or over comes back from, or in the lane that
 * returned. And no move from a place, by a button or the timeline's arrows, shows what the
 * place did with nothing run between (`movesShowingNothing`).
 */

import { ownCodeShown, type Place } from '@istalang/ista/playground';
import { placesShown } from 'ista-playground/view/history/place-shown.test-kit';
import {
  movesShowingNothing,
  pageStepped,
  stepsBackInto,
  stepsNotUndone,
} from 'ista-playground/view/pace/controls/steps-walked.test-kit';
import { exampleBuild } from 'ista-playground/web/page-program';
import { exampleStarted } from 'ista-playground/web/testing/example-started.test-kit';
import { expect, it } from 'vitest';
import { longTestTimeout } from '../../../test/timeouts.ts';
import { examples } from './examples.ts';
import { played, playedOut } from './examples-played.test-kit.ts';
import { hosts } from './hosts.ts';

it.each(examples)(
  'comes back from every step of “$title”',
  { timeout: longTestTimeout },
  async (example) => {
    const build = exampleBuild(example);
    const session = await exampleStarted(build, hosts);
    await playedOut(session, played[example.id]?.answers ?? {});
    const { stretches } = await session.done({ kind: 'places', after: -1, paths: ownCodeShown });
    const places: readonly Place[] = stretches.flatMap((stretch) => stretch.places);
    expect(places.length).toBeGreaterThan(0);
    const page = pageStepped(session.view, ownCodeShown);
    expect(await stepsNotUndone(page, places)).toEqual([]);
    expect((await stepsBackInto(page, places)).missed).toEqual([]);
    const shown = placesShown(session, ownCodeShown);
    expect(await movesShowingNothing(page, places, shown)).toEqual([]);
  },
);
