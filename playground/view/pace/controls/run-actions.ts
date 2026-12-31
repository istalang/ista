/**
 * What the run's buttons do, as one value (docs/work/playground/design-next.md, The run buttons,
 * twice): play, a debugger's steps and the next context, each with its words, its key and whether
 * it leads anywhere now.
 *
 * One value however many places draw the buttons: the frame makes it, binds its keys and gives it
 * to what is drawn inside (`RunActionsGiven`). A key bound by each mounted button would press
 * once per mount, and a step asked by each would answer over another's.
 */

import { createContext, useContext } from 'react';
import { usePageState } from '../../../kit/page-state.ts';
import { ranWords } from '../../../kit/words/names.ts';
import { type BaseSession, tell } from '../../base-session.ts';
import { intoLibrariesKey, lookedAt } from '../../history/position.ts';
import { usePageKey } from '../../page/page-key.ts';
import { playOn } from '../breakpoints.ts';
import { isPlaying } from '../pace.ts';
import type { PlacesHeld } from '../places-asked.ts';
import type { ControlProps } from './control.tsx';
import { useStepping } from './stepping.ts';

/** A button of the run: what `Control` draws, but for how. */
export type RunAction = Omit<ControlProps, 'look' | 'size'>;

/** The steps that stay in the context selected, in their order. */
export const stepWays = ['back', 'over', 'into', 'out'] as const;
type StepWay = (typeof stepWays)[number];

export interface RunActions {
  readonly play: RunAction;
  readonly steps: Readonly<Record<StepWay, RunAction>>;
  /** On to the next line that ran in another context, named in its words. */
  readonly context: RunAction;
}

const said = {
  back: { title: 'Step back', about: 'the line before, in this context', keys: 'Shift+F10' },
  over: {
    title: 'Step over',
    about: 'the next line in this context, calls on the line run whole',
    keys: 'F10',
  },
  into: {
    title: 'Step into',
    about: 'the first line of the function called here, or the next line',
    keys: 'F11',
  },
  out: {
    title: 'Step out',
    about: 'back to the line that called this function',
    keys: 'Shift+F11',
  },
} as const satisfies Record<StepWay, Pick<RunAction, 'title' | 'about' | 'keys'>>;

const ON_TO_NEXT = 'on to the next breakpoint';
const NO_OTHER = 'No other context';

/** Play or pause, as the run stands. */
function playAction(session: BaseSession): RunAction {
  const { run, breakpoints } = session.now;
  const isLive = run?.life === 'live';
  // A step under way plays the program too, wherever it was taken from: a pause ends it.
  const plays = isPlaying(session.now);
  // From a place in what ran it goes on to the next breakpoint come to after it, a run over too.
  const stops = breakpoints.on && breakpoints.at.some((each) => each.on);
  return {
    title: plays ? 'Pause' : 'Play',
    ...(plays ? { about: 'nothing passes' } : {}),
    ...(!plays && stops ? { about: ON_TO_NEXT } : {}),
    icon: plays ? 'pause' : 'play',
    keys: 'F8',
    isDisabled: isLive
      ? run.busySince !== undefined
      : !(stops && lookedAt(session.now) !== undefined),
    onPress: () => {
      if (plays) {
        session.look(undefined);
        tell(session, { kind: 'pause' });
      } else {
        playOn(session);
      }
    },
  };
}

/** The run's buttons over `session`; `places` are those of what ran, by which the next context is found. */
export function useRunActions(session: BaseSession, places: PlacesHeld): RunActions {
  const { now } = session;
  const [libraries] = usePageState(intoLibrariesKey, false);
  const { step, leads, next } = useStepping(session, libraries, places);
  const isBusy = now.run?.busySince !== undefined;
  const other = next === undefined ? undefined : ranWords(next, now);
  const stepOf = (way: StepWay): RunAction => ({
    ...said[way],
    icon: way,
    isDisabled: isBusy || !leads[way],
    onPress: () => step(way),
  });
  return {
    play: playAction(session),
    steps: { back: stepOf('back'), over: stepOf('over'), into: stepOf('into'), out: stepOf('out') },
    context: {
      title: 'Next context',
      about: other === undefined ? 'none runs' : `the next line that ran in another, ${other}`,
      icon: 'context',
      keys: 'F9',
      words: other ?? NO_OTHER,
      isDisabled: isBusy || !leads.context,
      onPress: () => step('context'),
    },
  };
}

/** Presses `action` at its key, wherever on the page the keyboard is. */
function useKeyOf({ keys, isDisabled, onPress }: RunAction): void {
  // A key of a button that does nothing now stays its own: F11 never fills the screen by chance.
  usePageKey(keys, isDisabled ? undefined : onPress);
}

/** Binds each of `actions` to its key, once for the page. */
export function useRunKeys({ play, steps, context }: RunActions): void {
  useKeyOf(play);
  useKeyOf(steps.back);
  useKeyOf(steps.over);
  useKeyOf(steps.into);
  useKeyOf(steps.out);
  useKeyOf(context);
}

/** The run's buttons as the frame around what is drawn made them. */
export const RunActionsGiven = createContext<RunActions | undefined>(undefined);

/** The run's buttons of the frame around; a test drawing them with no frame gives them itself. */
export function useRunActionsGiven(): RunActions {
  const given = useContext(RunActionsGiven);
  if (given === undefined) {
    throw new Error("The run's buttons are drawn outside a frame.");
  }
  return given;
}
