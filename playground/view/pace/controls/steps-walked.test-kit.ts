/**
 * The page's steps over a real session (stepping.ts `pageSteps`), for the tests of what a step
 * and a step back make of one another: pressed as a button presses them, with no component,
 * since a program is not built where a document is stood in for.
 */

import {
  barePlace,
  isSamePlace,
  isStepForward,
  onTrack,
  type PathsShown,
  type Place,
  type RanBy,
  resultOf,
  type Stepped,
  type StepWay,
  type View,
} from '@istalang/ista/playground';
import { placeNamed } from '@istalang/ista/playground/testing/run';
import { nothingGiven } from '../../../panels/testing/given.test-kit.ts';
import { baseSessionOf } from '../../base-session.ts';
import { pageSteps } from './stepping.ts';

/** Where a page stands: the place looked at, none at the present, and the context selected. */
export interface PageStood {
  readonly place: Place | undefined;
  readonly of: RanBy | undefined;
}

/** A step the page asked of its session, and the place it answered, with the stream that ran it; none where it answered none. */
export interface StepAnswered {
  readonly way: StepWay;
  readonly place: Place | undefined;
  readonly stream: string | undefined;
}

/** The steps of a page over `view`, by the `paths` shown. */
export function pageStepped(view: View, paths: PathsShown) {
  const steps = pageSteps();
  let answered: readonly StepAnswered[] = [];
  /** The view's `send`, each step's answer kept. */
  const heard: View['send'] = async (command) => {
    const answer = await view.send(command);
    if ('way' in command && answer.kind === 'done') {
      const { place } = answer.result as Stepped;
      const stream = place && view.get().moments[place.moment]?.stream;
      answered = [...answered, { way: command.way, place, stream }];
    }
    return answer;
  };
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
    /** Whether the button of `way` leads anywhere, in a frame no line called, every place of the run held. */
    async leads(way: StepWay): Promise<boolean> {
      const answer = await view.send({ kind: 'places', after: -1, paths });
      const stretches = resultOf(answer)?.stretches ?? [];
      const places = new Map(stretches.map((stretch) => [stretch.moment, stretch]));
      return steps.leads(view.get(), { isCalled: false, places })[way];
    },
    /** Looks at `place`, as a click on the timeline does. */
    look(place: Place): PageStood {
      view.look({ ...place, run: view.get().run?.run ?? -1 });
      return stood();
    },
    /** Presses the button of `way`; where the page stands once it is answered. */
    async press(way: StepWay): Promise<PageStood> {
      answered = [];
      await steps.step(
        { ...baseSessionOf(view, undefined, nothingGiven), command: heard },
        paths,
        way,
      );
      return stood();
    },
    /** What the session answered each step the last press asked of it, in order. */
    answered: (): readonly StepAnswered[] => answered,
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
 * What Step back into did from each of `places`, and every one from which the page did not stand
 * as its session answered (stepping.ts): at the place answered, whoever ran it selected, in the
 * lane that returned where it was another; and where none was answered, where the step back
 * stands. What is inside what returned is the session's to say (its step-back-into.test.ts).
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
  for (const place of places) {
    const began = page.look(place);
    // biome-ignore lint/performance/noAwaitInLoops: one page steps from each place in turn.
    const back = await page.press('back');
    page.look(place);
    const into = await page.press('backInto');
    const [{ place: returned, stream = '' } = { place: undefined }] = page.answered();
    // A lane's newest place is the present, looked at as no place.
    const stoodAt = page.placeStood();
    const isStood =
      returned === undefined
        ? said(into) === said(back)
        : stoodAt !== undefined &&
          isSamePlace(stoodAt, returned) &&
          into.of !== undefined &&
          onTrack(into.of)(stream);
    if (!isStood) {
      missed.push(
        `back into from ${said(began)}: at ${said(into)}, answered ${said({ place: returned, of: undefined })}`,
      );
    }
    const isOwnLane = began.of !== undefined && onTrack(began.of)(stream);
    inside += returned !== undefined && isOwnLane ? 1 : 0;
    lanes += returned !== undefined && !isOwnLane ? 1 : 0;
  }
  return { inside, lanes, missed };
}

/** The ways back a person moves from a place by a button. */
const backward = ['back', 'backInto'] as const;

/**
 * Every move from one of `places`, all of a run in its order, that changes nothing a person
 * sees (`shown`, view/history/place-shown.test-kit.ts) with nothing to account for it, each said
 * with how it was made: to the next place, as the timeline's arrows go, and by each button.
 * A step forward may come to the words it left where it ran lines between, a place that shows
 * otherwise (the last call of a function, gone over to its end); a step back may where a step
 * over from where it lands comes to where it began, which is that step undone. A step back
 * whose button is on (`leads`) and leaves the page on its place is one too. None where every
 * other move changes something. The buttons are pressed from `pressedFrom` alone, a sweep's slice of
 * the places (test/slices.ts).
 */
export async function movesShowingNothing(
  page: ReturnType<typeof pageStepped>,
  places: readonly Place[],
  shown: (place: Place) => Promise<string>,
  pressedFrom: readonly Place[] = places,
): Promise<readonly string[]> {
  const at = new Map(places.map((place, index) => [placeNamed(place), index]));
  // Each place is read once: a move is compared with many.
  const read = new Map<string, Promise<string>>();
  const shownOnce = (place: Place): Promise<string> => {
    const asked = read.get(placeNamed(place)) ?? shown(place);
    read.set(placeNamed(place), asked);
    return asked;
  };
  const isAlike = async (one: Place, other: Place) =>
    (await shownOnce(one)) === (await shownOnce(other));
  /** Whether a place between `from` and `to`, in the run's order, shows otherwise than `from`. */
  const ranBetween = async (from: Place, to: Place): Promise<boolean> => {
    const [first, last] = [at.get(placeNamed(from)) ?? -1, at.get(placeNamed(to)) ?? -1];
    const between = places.slice(Math.min(first, last) + 1, Math.max(first, last));
    const alike = await Promise.all(between.map((each) => isAlike(from, each)));
    return first >= 0 && last >= 0 && alike.includes(false);
  };
  const press = async (way: StepWay, from: Place): Promise<Place | undefined> => {
    page.look(from);
    await page.press(way);
    return page.placeStood();
  };
  /** Where `way` comes to from `from`, if that shows what `from` did with nothing to account for it. */
  const cameNowhere = async (way: StepWay, from: Place): Promise<Place | undefined> => {
    const to = await press(way, from);
    if (to === undefined || isSamePlace(from, to)) {
      // Asked of the place alone, where the press left the page on it.
      page.look(from);
      return !isStepForward(way) && (await page.leads(way)) ? from : undefined;
    }
    if (!(await isAlike(from, to))) {
      return undefined;
    }
    const isAccounted = isStepForward(way)
      ? await ranBetween(from, to)
      : isSamePlace((await press('over', to)) ?? to, from);
    return isAccounted ? undefined : to;
  };
  const empty: string[] = [];
  for (const place of pressedFrom) {
    for (const way of [...forward, ...backward]) {
      // biome-ignore lint/performance/noAwaitInLoops: one page moves from each place in turn.
      const to = await cameNowhere(way, place);
      if (to !== undefined) {
        empty.push(`${way} from ${placeNamed(place)} to ${placeNamed(to)}`);
      }
    }
  }
  const next = await Promise.all(
    places.slice(1).map(async (place, before) => {
      const from = places[before];
      return from !== undefined && (await isAlike(from, place))
        ? [`the next place from ${placeNamed(from)} to ${placeNamed(place)}`]
        : [];
    }),
  );
  return [...next.flat(), ...empty];
}
