/**
 * The timeline's controls (the drawing the human approved, docs/work/playground/plan.md,
 * Stepping): play, a debugger's steps, the next context by its name, the newest place, stop.
 */

import type { ReactNode } from 'react';
import { usePageState } from '../../../kit/page-state.ts';
import { ranWords } from '../../../kit/words/names.ts';
import { type BaseSession, tell } from '../../../view/base-session.ts';
import { intoLibrariesKey, lookedAt } from '../../../view/history/position.ts';
import { playOn } from '../../../view/pace/breakpoints.ts';
import { isPlaying } from '../../../view/pace/pace.ts';
import type { PlacesHeld } from '../places-asked.ts';
import { newestPlace } from '../seek.ts';
import { Control, type ControlProps } from './control.tsx';
import { useStepping } from './stepping.ts';

/** The steps that stay in the context selected, in their order. */
const steps: readonly (Pick<ControlProps, 'title' | 'about' | 'keys'> & {
  readonly way: 'back' | 'over' | 'into' | 'out';
})[] = [
  {
    way: 'back',
    title: 'Step back',
    about: 'the line before, in this context',
    keys: 'Shift+F10',
  },
  {
    way: 'over',
    title: 'Step over',
    about: 'the next line in this context, calls on the line run whole',
    keys: 'F10',
  },
  {
    way: 'into',
    title: 'Step into',
    about: 'the first line of the function called here, or the next line',
    keys: 'F11',
  },
  {
    way: 'out',
    title: 'Step out',
    about: 'back to the line that called this function',
    keys: 'Shift+F11',
  },
];

const PLAYS = 'answers pass as they come, and the clock moves by itself when nothing waits for you';
const ON_TO_NEXT = 'on to the next breakpoint; ';
const NO_OTHER = 'No other context';

const Apart = (): ReactNode => (
  <span
    aria-hidden="true"
    className="mx-[7px] h-5 w-px flex-none bg-line3 opacity-70 small:hidden"
  />
);

/** The steps, and the next context by its name. */
function Steps({
  session,
  places,
}: {
  readonly session: BaseSession;
  readonly places: PlacesHeld;
}): ReactNode {
  const { now } = session;
  const [libraries] = usePageState(intoLibrariesKey, false);
  const { step, leads, next } = useStepping(session, libraries, places);
  const isBusy = now.run?.busySince !== undefined;
  const other = next === undefined ? undefined : ranWords(next, now);
  return (
    <>
      {steps.map(({ way, ...said }) => (
        <Control
          {...said}
          icon={way}
          isDisabled={isBusy || !leads[way]}
          key={way}
          onPress={() => step(way)}
        />
      ))}
      <Apart />
      <Control
        about={other === undefined ? 'none runs' : `the next line that ran in another, ${other}`}
        icon="context"
        isDisabled={isBusy || !leads.context}
        keys="F9"
        onPress={() => step('context')}
        title="Next context"
        words={other ?? NO_OTHER}
      />
    </>
  );
}

export function RunControls({
  session,
  places,
}: {
  readonly session: BaseSession;
  /** The places of what ran, by which the next context is named. */
  readonly places: PlacesHeld;
}): ReactNode {
  const { run, position, ...now } = session.now;
  const isLive = run?.life === 'live';
  // A step under way plays the program too, wherever it was taken from: a pause ends it.
  const plays = isPlaying(session.now);
  const looked = lookedAt(session.now);
  // From a place in what ran it goes on to the next breakpoint come to after it, a run over too.
  const { at, on } = session.now.breakpoints;
  const stops = on && at.some((each) => each.on);
  const newest = newestPlace({ run, ...now });
  return (
    // biome-ignore lint/a11y/useSemanticElements: a group of buttons is no fieldset: nothing here is a form.
    <div
      aria-label="Run control"
      className="flex flex-none items-center gap-[3px] small:w-full small:min-w-0 small:flex-wrap"
      role="group"
    >
      <Control
        about={plays ? 'nothing passes' : `${stops ? ON_TO_NEXT : ''}${PLAYS}`}
        icon={plays ? 'pause' : 'play'}
        isDisabled={isLive ? run.busySince !== undefined : !(stops && looked !== undefined)}
        keys="F8"
        look="main"
        onPress={() => {
          if (plays) {
            session.look(undefined);
            tell(session, { kind: 'pause' });
          } else {
            playOn(session);
          }
        }}
        title={plays ? 'Pause' : 'Play'}
      />
      <Apart />
      <Steps places={places} session={session} />
      <Apart />
      <Control
        about="the newest place, nothing run"
        icon="end"
        isDisabled={newest === undefined || position === undefined}
        onPress={() => session.look(newest)}
        title="To the end"
      />
      <Control
        about="ends the program"
        icon="stop"
        isDisabled={!isLive}
        onPress={() => tell(session, { kind: 'stop' })}
        title="Stop"
      />
    </div>
  );
}
