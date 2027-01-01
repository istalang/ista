/**
 * Step back over the examples' runs (ista-playground's steps-taken.ts): each example played to
 * its end as a person plays it, then from every place of it and by every step forward, that step
 * then Step back is the place it began, its context selected.
 */

import { ownCodeShown, type Place } from '@istalang/ista/playground';
import { pageStepped } from 'ista-playground/view/pace/controls/steps-walked.test-kit';
import { exampleBuild } from 'ista-playground/web/page-program';
import { exampleStarted } from 'ista-playground/web/testing/example-started.test-kit';
import { expect, it } from 'vitest';
import { longTestTimeout } from '../../../test/timeouts.ts';
import { examples } from './examples.ts';
import { played, playedOut } from './examples-played.test-kit.ts';
import { hosts } from './hosts.ts';

const forward = ['over', 'into', 'out'] as const;
const said = (stood: unknown): string => JSON.stringify(stood);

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
    const missed: string[] = [];
    for (const place of places) {
      for (const way of forward) {
        const began = page.look(place);
        // biome-ignore lint/performance/noAwaitInLoops: one page steps from each place in turn.
        const came = await page.press(way);
        const again = said(came) === said(began) ? began : await page.press('back');
        if (said(again) !== said(began)) {
          missed.push(`${way} from ${said(began)}: back at ${said(again)}`);
        }
      }
    }
    expect(missed).toEqual([]);
  },
);
