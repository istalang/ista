/**
 * The timeline, the frame's own panel of the bottom (docs/arch/playground.md, Pacing, Stepping):
 * the run's controls (../../view/pace/controls/), its clock with the menu that moves it
 * (clock/clock-menu.tsx) and the pace in a word and a line, which it says in the bar of its place,
 * and the tracks (tracks.tsx).
 *
 * - **Playing or paused, nothing between.** Play lets answers and due timers through as they
 *   come; paused, a step lets through what it takes to get where it goes.
 * - **At the newest place the pace is the run's,** never a replay; before it, the clock says the
 *   time of the place looked at.
 * - **A press on a mark of the past looks at it:** the page stands there, as it was then.
 * - **A press on a held mark lets the next in order through,** whichever mark it was, and says
 *   which went: the order is the session's, never the person's pick.
 */

import { isPaused, isPlaying, runThere } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Button } from 'react-aria-components';
import { Pill, type PillTone, Tick } from '../../kit/blocks/badge.tsx';
import { usePageState } from '../../kit/page-state.ts';
import { InBar } from '../../kit/place/in-bar.tsx';
import { dayAndTime } from '../../kit/words/times.ts';
import { type BaseSession, tell } from '../../view/base-session.ts';
import { intoLibrariesKey, lookBack, lookedAt, newestPlace } from '../../view/history/position.ts';
import { Control } from '../../view/pace/controls/control.tsx';
import { useRunActionsGiven } from '../../view/pace/controls/run-actions.ts';
import { RunButtons } from '../../view/pace/controls/run-buttons.tsx';
import { hasRan, hideReturnedKey, nothingShown } from '../../view/ran.ts';
import { runEnd } from '../../view/run.ts';
import type { CodeLooked } from '../code/code-looked.ts';
import { useKept } from '../layout/kept-state.ts';
import { useFrameOwn } from '../places/frame-own.ts';
import { ClockMenu } from './clock/clock-menu.tsx';
import { moveClock } from './clock/clock-moves.ts';
import type { MarkPress } from './model/rows.ts';
import { isScaleTurns, scaleKey, scaleOf, scaleTurns } from './model/scale.ts';
import { timelineOf } from './model/timeline-model.ts';
import { isAtHit, nextWords, paceWords, stoodWords } from './pace-words.ts';
import { seekOver } from './seek.ts';
import { Tracks } from './tracks.tsx';

const HIDE = 'Hide returned';
const INTO_LIBRARIES = 'Step into libraries';
const NOTHING = 'Nothing has run yet';
const NO_TIME = '--:--';
const SCALE = 'Scale';
/** A step of the scale's slider, in turns (model/columns.ts `scaleOf`). */
const scaleStep = 0.01;
// How the run stands, in the pill's word.
const AT_BREAKPOINT = 'At a breakpoint';
const REPLAY = 'Replay';
const PAUSED = 'Paused';

/** The pace in a word: a replay, paused or playing; none while nothing runs or a line is running. */
function modeOf(
  session: BaseSession,
  isLooking: boolean,
): { readonly words: string; readonly tone: PillTone } | undefined {
  const { run } = session.now;
  if (isAtHit(session.now, lookedAt(session.now))) {
    return { words: AT_BREAKPOINT, tone: 'you' };
  }
  // A step under way from a place looked at plays the program until it is there.
  if (isLooking && !isPlaying(session.now)) {
    return { words: REPLAY, tone: 'replay' };
  }
  if (run?.life !== 'live' || run.busySince !== undefined) {
    return undefined;
  }
  return run.paused ? { words: PAUSED, tone: 'you' } : { words: 'Playing', tone: 'wait' };
}

/** What a press on a mark does: looks at it, moves the clock to it, or lets the next held through. */
function pressed(session: BaseSession, press: MarkPress): void {
  const run = session.now.run?.run;
  if (press.kind === 'lookAt') {
    if (run !== undefined) {
      lookBack(session, { run, moment: press.moment });
    }
    return;
  }
  if (press.kind === 'moveTo') {
    moveClock(session, { timer: press.timer });
  } else {
    session.look(undefined);
    const next = nextWords(session.now);
    tell(session, { kind: 'step' });
    session.say(
      next === undefined
        ? 'Nothing was held to let through.'
        : `Let through ${next}, the next in order.`,
    );
  }
}

/** Something the timeline does or not, ticked. */
function Ticked({
  title,
  on,
  onChange,
}: {
  readonly title: string;
  readonly on: boolean;
  readonly onChange: (on: boolean) => void;
}): ReactNode {
  return (
    <Button
      aria-pressed={on}
      // Its words give way after the sentence does, never its tick.
      className="flex min-w-6 shrink cursor-pointer items-center gap-2 whitespace-nowrap border-0 bg-transparent p-1 text-[13px] text-mute hover:text-ink small:hidden"
      onPress={() => onChange(!on)}
    >
      <Tick on={on} />
      <span className="min-w-0 truncate">{title}</span>
    </Button>
  );
}

/** Whether a step into stops at a library's lines: every program can call one, the std. */
function IntoLibraries(): ReactNode {
  const [on, setOn] = usePageState(intoLibrariesKey, false);
  return <Ticked on={on} onChange={setOn} title={INTO_LIBRARIES} />;
}

function HideReturned({ session }: { readonly session: BaseSession }): ReactNode {
  const { starts, contexts } = session.now;
  const [hideReturned, setHideReturned] = usePageState(hideReturnedKey, false);
  const hasReturned = [...starts.values(), ...contexts.values()].some(
    ({ state }) => state === 'returned',
  );
  return hasReturned ? <Ticked on={hideReturned} onChange={setHideReturned} title={HIDE} /> : null;
}

/** How wide the timeline's columns are: the page's own, the width they have by themselves its middle. */
function Scale(): ReactNode {
  const [turns, setTurns] = useKept(scaleKey, isScaleTurns, 0);
  return (
    // At the bar's right end whatever the bar's width: where the bar is short of room even with its
    // sentence and its ticks' words given way, it scrolls under the slider, never the slider away.
    <span className="sticky right-0 flex flex-none items-center self-stretch bg-pane pl-2 small:hidden">
      <input
        aria-label={SCALE}
        className="w-24 cursor-pointer accent-ice"
        max={scaleTurns}
        min={-scaleTurns}
        onChange={({ target }) => setTurns(Number(target.value))}
        step={scaleStep}
        title={SCALE}
        type="range"
        value={turns}
      />
    </span>
  );
}

const Apart = (): ReactNode => (
  <span
    aria-hidden="true"
    className="mx-2 mid:mx-1 h-5 w-px flex-none bg-line3 opacity-70 small:hidden"
  />
);

/**
 * What the run is driven by, in the bar of the timeline's place: the run's buttons, the next
 * context by its name, the newest place; then the clock, the pace in a word and in a line. Stopping
 * the program is the top bar's (../top-bar/header.tsx): one button for the run as a whole.
 */
function Controls({
  session,
  code,
}: {
  readonly session: BaseSession;
  readonly code: CodeLooked;
}): ReactNode {
  const { now } = session;
  const actions = useRunActionsGiven();
  const replayed = lookedAt(now);
  const mode = modeOf(session, replayed !== undefined);
  const isHeldBack = isPaused(now) && replayed === undefined;
  const newest = newestPlace(now);
  const { clock: time } = runThere(now);
  const pace = paceWords(now, replayed, code);
  return (
    <>
      <Apart />
      {/* biome-ignore lint/a11y/useSemanticElements: a group of buttons is no fieldset: nothing here is a form. */}
      <div aria-label="Run control" className="flex flex-none items-center gap-[3px]" role="group">
        <RunButtons size="bar" />
        <Apart />
        <Control {...actions.context} />
        <Apart />
        <Control
          about="the newest place, nothing run"
          icon="end"
          isDisabled={newest === undefined || now.position === undefined}
          onPress={() => session.look(newest)}
          title="To the end"
        />
      </div>
      <ClockMenu session={session} />
      <time
        className="mr-1 ml-2 flex-none whitespace-nowrap font-medium font-mono text-[14px] text-ink tracking-[-0.03em]"
        {...(time === undefined ? {} : { dateTime: new Date(time).toISOString() })}
      >
        {time === undefined ? NO_TIME : dayAndTime(time)}
      </time>
      {mode === undefined ? null : (
        <Pill small={true} tone={mode.tone}>
          {mode.words}
        </Pill>
      )}
      <span
        className={`min-w-0 flex-1 shrink-[1000] truncate pl-1 text-[13px] ${isHeldBack ? 'text-amber' : 'text-text'}`}
        // A failure's reason is as long as its message: cut by the bar, whole where the pointer rests.
        title={pace}
      >
        {pace}
      </span>
      <IntoLibraries />
      <HideReturned session={session} />
      {/* Nothing to scale before anything ran. */}
      {hasRan(now) ? <Scale /> : null}
    </>
  );
}

/** Timeline, the frame's own panel of the bottom: its controls in the bar there, over its tracks. */
export function Timeline({ session }: { readonly session: BaseSession }): ReactNode {
  const { now } = session;
  const { code, places } = useFrameOwn();
  const [hideReturned] = usePageState(hideReturnedKey, false);
  const [libraries] = usePageState(intoLibrariesKey, false);
  const [turns] = useKept(scaleKey, isScaleTurns, 0);
  const timeline = timelineOf(now, places, hideReturned, scaleOf(turns));
  const replayed = lookedAt(now);
  const whose = replayed?.ran ?? session.selection;
  const said = whose === undefined ? 'The newest' : stoodWords(now, whose, code);
  return (
    <div
      className={`flex min-h-0 flex-1 flex-col ${replayed === undefined ? '' : 'shadow-[inset_0_2px_0_var(--color-ink)]'}`}
    >
      <InBar>
        <Controls code={code} session={session} />
      </InBar>
      <Tracks
        end={runEnd(now)}
        none={nothingShown(now, NOTHING)}
        onPress={(press) => pressed(session, press)}
        onSelect={({ node }) => session.select(node.ran)}
        said={said}
        seek={seekOver(session, timeline.layout, libraries)}
        timeline={timeline}
      />
    </div>
  );
}
