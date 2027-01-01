/**
 * The page's steps over a real session (stepping.ts `pageSteps`), for the tests of what a step
 * and a step back make of one another: pressed as a button presses them, with no component,
 * since a program is not built where a document is stood in for.
 */

import {
  barePlace,
  type PathsShown,
  type Place,
  type RanBy,
  type StepWay,
  type View,
} from '@istalang/ista/playground';
import { nothingGiven } from '../../../panels/testing/given.test-kit.ts';
import { baseSessionOf } from '../../base-session.ts';
import { pageSteps } from './stepping.ts';

/** Where a page stands: the place looked at, none at the present, and the context selected. */
export interface PageStood {
  readonly place: Place | undefined;
  readonly of: RanBy | undefined;
}

/** The steps of a page over `view`, by the `paths` shown. */
export function pageStepped(view: View, paths: PathsShown) {
  const steps = pageSteps();
  const stood = (): PageStood => {
    const { position, selection } = view.get();
    return { place: position && barePlace(position), of: selection };
  };
  return {
    stood,
    /** Whether a step back undoes a step of the page's, as it stands. */
    undoes: (): boolean => steps.undone(view.get()) !== undefined,
    /** Whether the button of `way` leads anywhere, in a frame no line called. */
    leads: (way: StepWay): boolean => steps.leads(view.get(), false)[way],
    /** Looks at `place`, as a click on the timeline does. */
    look(place: Place): PageStood {
      view.look({ ...place, run: view.get().run?.run ?? -1 });
      return stood();
    },
    /** Presses the button of `way`; where the page stands once it is answered. */
    async press(way: StepWay): Promise<PageStood> {
      await steps.step(baseSessionOf(view, undefined, nothingGiven), paths, way);
      return stood();
    },
  };
}

/** The steps forward a person takes. */
export const forward = ['over', 'into', 'out'] as const;

/**
 * Every step forward from each of `places` that Step back does not undo, each said with where
 * it began and where back left the page: none where every step comes back.
 */
export async function stepsNotUndone(
  page: ReturnType<typeof pageStepped>,
  places: readonly Place[],
): Promise<readonly string[]> {
  const said = (stood: PageStood): string => JSON.stringify(stood);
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
  return missed;
}
