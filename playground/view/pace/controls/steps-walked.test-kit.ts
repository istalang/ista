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
