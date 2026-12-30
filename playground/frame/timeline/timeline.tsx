/**
 * The timeline at the foot of the page (docs/arch/playground.md, Pacing, The record): the run's
 * four controls, its clock, the pace in a word and a line, and the tracks (tracks.tsx).
 *
 * - **Playing or paused, nothing between.** Play lets answers and due timers through as they
 *   come; paused, Forward lets exactly one through.
 * - **Back and Forward walk what already ran** (position-walk.ts): a line at a time, on to
 *   whatever context ran next, over a library's lines unless asked to stop there. The clock then
 *   says that place's time, and Play looks at the present again.
 * - **A press on a mark of the past looks at it:** the page stands there, as it was then.
 * - **A press on a held mark lets the next in order through,** whichever mark it was, and says
 *   which went: the order is the session's, never the person's pick.
 */

import type { ReactNode } from 'react';
import { Button } from 'react-aria-components';
import { Pill, type PillTone, Tick } from '../../kit/blocks/badge.tsx';
import { usePageState } from '../../kit/page-state.ts';
import { dayAndTime } from '../../kit/words/times.ts';
import { builtInIds } from '../../panels/built-in-ids.ts';
import { type BaseSession, tell } from '../../view/base-session.ts';
import { lookBack, lookedAt, REPLAY } from '../../view/history/position.ts';
import { stepsRead } from '../../view/history/steps-read.ts';
import { PAUSED } from '../../view/pace.ts';
import { hideReturnedKey } from '../../view/ran.ts';
import { runEnd } from '../../view/run.ts';
import { nextWords, paceWords } from './pace-words.ts';
import { canGoBack, placeAfter, placeBefore } from './position-walk.ts';
import { type MarkPress, timelineOf } from './timeline-model.ts';
import { Tracks } from './tracks.tsx';

const icons = {
  back: 'M4 4h2v12H4zM16 4v12l-9-6z',
  play: 'M6 3.5v13l10-6.5z',
  pause: 'M5 4h3.5v12H5zM11.5 4H15v12h-3.5z',
  forward: 'M14 4h2v12h-2zM4 4v12l9-6z',
  stop: 'M5 5h10v10H5z',
} as const;

function Control({
  label,
  icon,
  isDisabled,
  isMain = false,
  onPress,
}: {
  readonly label: string;
  readonly icon: keyof typeof icons;
  readonly isDisabled: boolean;
  readonly isMain?: boolean;
  readonly onPress: () => void;
}): ReactNode {
  return (
    <Button
      aria-label={label}
      className={`grid size-[34px] cursor-pointer place-items-center rounded-lg border-0 small:size-11 disabled:cursor-default disabled:bg-transparent disabled:text-line3 ${isMain ? 'bg-ice text-on' : 'bg-transparent text-ink hover:bg-hover'}`}
      isDisabled={isDisabled}
      onPress={onPress}
    >
      <svg aria-hidden="true" fill="currentColor" height="20" viewBox="0 0 20 20" width="20">
        <path d={icons[icon]} />
      </svg>
    </Button>
  );
}

const PLAY =
  'Play: answers pass as they come, and the clock moves by itself when nothing waits for you';
const PAUSE = 'Pause: nothing passes';
const FORWARD = 'Forward: pause, and let one answer or timer through';
const NEXT_LINE = 'Next line';
const STOP = 'Stop the program';
const HIDE = 'Hide returned';
const THROUGH_LIBRARIES = 'Step through libraries';
/** The page's own state: whether the walk stops in libraries. */
const throughLibrariesKey = 'through-libraries';
const BACK = 'Back: the line before, whatever context ran it';
const NO_TIME = '--:--';

/** The pace in a word: a replay, paused or playing; none while nothing runs or a line is running. */
function modeOf(
  session: BaseSession,
  isReplay: boolean,
): { readonly words: string; readonly tone: PillTone } | undefined {
  const { run } = session.viewed;
  if (isReplay) {
    return { words: REPLAY, tone: 'replay' };
  }
  if (run?.life !== 'live' || run.busySince !== undefined) {
    return undefined;
  }
  return run.paused ? { words: PAUSED, tone: 'you' } : { words: 'Playing', tone: 'wait' };
}

/** What a press on a mark does: looks at it, moves the clock to it, or lets the next held through. */
function pressed(session: BaseSession, press: MarkPress): void {
  const run = session.viewed.run?.run;
  if (press.kind === 'lookAt') {
    if (run !== undefined) {
      lookBack(session, { run, moment: press.moment });
    }
    return;
  }
  session.look(undefined);
  if (press.kind === 'moveTo') {
    tell(session, { kind: 'clock', move: { timer: press.timer } });
  } else {
    const next = nextWords(session.viewed);
    tell(session, { kind: 'step' });
    session.say(
      next === undefined
        ? 'Nothing was held to let through.'
        : `Let through ${next}, the next in order.`,
    );
  }
}

function RunControls({ session }: { readonly session: BaseSession }): ReactNode {
  const { viewed } = session;
  const { run, position } = viewed;
  const leave = () => session.look(undefined);
  const isLive = run?.life === 'live';
  const isBusy = run?.busySince !== undefined;
  const isPlaying = isLive && !run.paused && position === undefined;
  const canStep = isLive && viewed.next?.step !== undefined;
  const [throughLibraries] = usePageState(throughLibrariesKey, false);
  const way = { read: stepsRead(session.command), throughLibraries };
  /** Shows `place`; where the walk leads nowhere, `none` says what then. */
  const walk = (place: ReturnType<typeof placeAfter>, none: () => void) => {
    place
      .then((next) => (next === undefined ? none() : lookBack(session, next)))
      .catch((error: unknown) => session.say(String(error)));
  };
  const play = () => {
    leave();
    tell(session, { kind: isPlaying ? 'pause' : 'play' });
  };
  const forward = () => {
    if (position === undefined) {
      tell(session, { kind: 'step' });
    } else {
      // Past the last moment is the present.
      walk(placeAfter(viewed, position, way), leave);
    }
  };
  return (
    // biome-ignore lint/a11y/useSemanticElements: a group of buttons is no fieldset: nothing here is a form.
    <div aria-label="Run control" className="flex flex-none gap-0.5" role="group">
      <Control
        icon="back"
        isDisabled={!canGoBack(viewed, position, way) || isBusy}
        label={BACK}
        // Before the first place is nowhere: the page stays where it looks.
        onPress={() => walk(placeBefore(viewed, position, way), () => undefined)}
      />
      <Control
        icon={isPlaying ? 'pause' : 'play'}
        isDisabled={!isLive || isBusy}
        isMain={true}
        label={isPlaying ? PAUSE : PLAY}
        onPress={play}
      />
      <Control
        icon="forward"
        isDisabled={position === undefined && !canStep}
        label={position === undefined ? FORWARD : NEXT_LINE}
        onPress={forward}
      />
      <Control
        icon="stop"
        isDisabled={!isLive}
        label={STOP}
        onPress={() => tell(session, { kind: 'stop' })}
      />
    </div>
  );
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
      className="flex cursor-pointer items-center gap-2 whitespace-nowrap border-0 bg-transparent p-1 text-[13px] text-mute hover:text-ink small:hidden"
      onPress={() => onChange(!on)}
    >
      <Tick on={on} />
      {title}
    </Button>
  );
}

/** Whether Back and Forward stop at the lines of a library too; offered where the program links one. */
function ThroughLibraries({ session }: { readonly session: BaseSession }): ReactNode {
  const [on, setOn] = usePageState(throughLibrariesKey, false);
  const links = session.viewed.build?.taken?.files?.some(({ library }) => library === true);
  return links === true ? <Ticked on={on} onChange={setOn} title={THROUGH_LIBRARIES} /> : null;
}

function HideReturned({ session }: { readonly session: BaseSession }): ReactNode {
  const { starts, contexts } = session.viewed;
  const [hideReturned, setHideReturned] = usePageState(hideReturnedKey, false);
  const hasReturned = [...starts.values(), ...contexts.values()].some(
    ({ state }) => state === 'returned',
  );
  return hasReturned ? <Ticked on={hideReturned} onChange={setHideReturned} title={HIDE} /> : null;
}

export function TimelineBar({ session }: { readonly session: BaseSession }): ReactNode {
  const { viewed } = session;
  const [hideReturned] = usePageState(hideReturnedKey, false);
  const looked = lookedAt(viewed);
  const mode = modeOf(session, looked !== undefined);
  const isHeldBack = viewed.run?.life === 'live' && viewed.run.paused && looked === undefined;
  // Looking back, the clock is that moment's: nothing takes time inside a stretch.
  const time = looked?.moment.at ?? viewed.clock;
  return (
    <section
      aria-label="Timeline"
      className={`min-w-0 border-line2 border-t bg-bg ${looked === undefined ? '' : 'shadow-[inset_0_2px_0_var(--color-ink)]'}`}
    >
      <div className="flex min-h-12 min-w-0 items-center gap-3.5 border-line border-b px-3.5 py-1.5 small:flex-wrap small:gap-x-2.5 small:gap-y-1 small:px-2.5">
        <RunControls session={session} />
        <Button
          aria-label="Open Clock"
          className="flex-none cursor-pointer whitespace-nowrap border-0 bg-transparent p-0 font-medium font-mono text-[16px] text-ink tracking-[-0.03em]"
          onPress={() => session.open(builtInIds.clock)}
        >
          {time === undefined ? NO_TIME : dayAndTime(time)}
        </Button>
        {mode === undefined ? null : (
          <Pill small={true} tone={mode.tone}>
            {mode.words}
          </Pill>
        )}
        <span
          className={`min-w-0 flex-1 truncate text-[13px] mid:whitespace-normal small:basis-full ${isHeldBack ? 'text-amber' : 'text-text'}`}
        >
          {paceWords(viewed, looked)}
        </span>
        <ThroughLibraries session={session} />
        <HideReturned session={session} />
      </div>
      <Tracks
        end={runEnd(viewed)}
        onPress={(press) => pressed(session, press)}
        onSelect={({ node }) => session.select(node.ran)}
        timeline={timelineOf(viewed, hideReturned)}
      />
    </section>
  );
}
