/**
 * The page's steps over a real session (stepping.ts `pageSteps`), for the tests of what a step
 * and a step back make of one another: pressed as a button presses them, with no component,
 * since a program is not built where a document is stood in for.
 */

import {
  barePlace,
  isSamePlace,
  onTrack,
  type PathsShown,
  type Place,
  type RanBy,
  type StepWay,
  sameTrack,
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
    /** The place the page stands at: the one looked at, or at the present the newest of what is selected. */
    placeStood(): Place | undefined {
      const { position, selection, moments } = view.get();
      const newest = selection && moments.findLast(({ stream }) => onTrack(selection)(stream));
      return position ? barePlace(position) : newest && { moment: newest.moment };
    },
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

/**
 * What Step back into did from each of `places`, and every one from which it did not land as it
 * says it does (stepping.ts, the session's places-stepped.ts). Where it is not the step back:
 * on the track stepped, a step out or over from there comes back, at once or by one step over
 * more; in another context's lane, which no step forward leaves, that context is selected.
 */
export async function stepsBackInto(
  page: ReturnType<typeof pageStepped>,
  places: readonly Place[],
): Promise<{
  readonly inside: number;
  readonly lanes: number;
  readonly missed: readonly string[];
}> {
  const said = (stood: PageStood): string => JSON.stringify(stood);
  const missed: string[] = [];
  let [inside, lanes] = [0, 0];
  /** Whether `way` from `from`, then at most one step over, stands at `place`. */
  const comesTo = async (way: 'out' | 'over', from: Place, place: Place): Promise<boolean> => {
    page.look(from);
    for (const each of [way, 'over'] as const) {
      // biome-ignore lint/performance/noAwaitInLoops: the step over is from where the first left the page.
      await page.press(each);
      const stood = page.placeStood();
      if (stood !== undefined && isSamePlace(stood, place)) {
        return true;
      }
    }
    return false;
  };
  for (const place of places) {
    const began = page.look(place);
    // biome-ignore lint/performance/noAwaitInLoops: one page steps from each place in turn.
    const back = await page.press('back');
    page.look(place);
    const into = await page.press('backInto');
    // Where nothing returned it is the step back, which says nothing of its own.
    const returned = said(into) === said(back) ? undefined : into.place;
    const isOtherLane = began.of && into.of && !sameTrack(began.of, into.of);
    if (returned !== undefined && isOtherLane) {
      lanes += 1;
    } else if (returned !== undefined) {
      inside += 1;
      const comes =
        (await comesTo('out', returned, place)) || (await comesTo('over', returned, place));
      if (!comes) {
        missed.push(
          `back into from ${said(began)}: at ${said(into)}, no step out or over comes back`,
        );
      }
    }
  }
  return { inside, lanes, missed };
}
