/**
 * The timeline at the foot of the page (docs/arch/playground.md, Pacing, The record): the run's
 * four controls, its clock, the pace in a word and a line, and the tracks (tracks.tsx).
 *
 * - **Playing or paused, nothing between.** Play lets answers and due timers through as they
 *   come; paused, Forward lets exactly one through. In a replay the same two buttons walk the
 *   record instead, and Play leaves it.
 * - **A press on a held mark lets the next in order through,** whichever mark it was, and says
 *   which went: the order is the session's, never the person's pick.
 */

import type { ReactNode } from 'react';
import { Button } from 'react-aria-components';
import { Pill, type PillTone, Tick } from '../../kit/blocks/badge.tsx';
import { usePageState } from '../../kit/page-state.ts';
import { ranWords } from '../../kit/words/names.ts';
import { dayAndTime } from '../../kit/words/times.ts';
import { builtInIds } from '../../panels/built-in-ids.ts';
import { type BaseSession, tell } from '../../view/base-session.ts';
import { PAUSED } from '../../view/pace.ts';
import { hideReturnedKey } from '../../view/ran.ts';
import { REPLAY, useReplayControl } from '../../view/replay.ts';
import { isEnded } from '../../view/run.ts';
import { nextWords, paceWords } from './pace-words.ts';
import { stepBack, stepForward } from './replay-steps.ts';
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
const BACK_NONE = 'Select a context to step back through it';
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

/** What a press on a mark does: goes to it, moves the clock to it, or lets the next held through. */
function pressed(session: BaseSession, press: MarkPress): void {
  if (press.kind === 'goTo') {
    session.select(press.ran);
    if (press.site !== undefined) {
      session.openSource(press.site);
    }
  } else if (press.kind === 'moveTo') {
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
  const { run } = viewed;
  const { replay, show, leave } = useReplayControl(session);
  const isLive = run?.life === 'live';
  const isBusy = run?.busySince !== undefined;
  const isPlaying = isLive && !run.paused && replay === undefined;
  const back = stepBack(viewed, replay);
  const subject = replay?.ran ?? viewed.selection;
  const canStep = isLive && viewed.next?.step !== undefined;
  const play = () => {
    leave();
    tell(session, { kind: isPlaying ? 'pause' : 'play' });
  };
  const forward = () => {
    if (replay === undefined) {
      tell(session, { kind: 'step' });
    } else {
      const next = stepForward(viewed, replay);
      if (next === undefined) {
        leave();
      } else {
        show(next);
      }
    }
  };
  return (
    // biome-ignore lint/a11y/useSemanticElements: a group of buttons is no fieldset: nothing here is a form.
    <div aria-label="Run control" className="flex flex-none gap-0.5" role="group">
      <Control
        icon="back"
        isDisabled={back === undefined || isBusy}
        label={subject === undefined ? BACK_NONE : `Step back through ${ranWords(subject, viewed)}`}
        onPress={() => back && show(back)}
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
        isDisabled={replay === undefined && !canStep}
        label={replay === undefined ? FORWARD : NEXT_LINE}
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

function HideReturned({ session }: { readonly session: BaseSession }): ReactNode {
  const { starts, contexts } = session.viewed;
  const [hideReturned, setHideReturned] = usePageState(hideReturnedKey, false);
  const hasReturned = [...starts.values(), ...contexts.values()].some(
    ({ state }) => state === 'returned',
  );
  return hasReturned ? (
    <Button
      aria-pressed={hideReturned}
      className="flex cursor-pointer items-center gap-2 whitespace-nowrap border-0 bg-transparent p-1 text-[13px] text-mute hover:text-ink small:hidden"
      onPress={() => setHideReturned(!hideReturned)}
    >
      <Tick on={hideReturned} />
      {HIDE}
    </Button>
  ) : null;
}

export function TimelineBar({ session }: { readonly session: BaseSession }): ReactNode {
  const { viewed } = session;
  const { replay, leave } = useReplayControl(session);
  const [hideReturned] = usePageState(hideReturnedKey, false);
  const mode = modeOf(session, replay !== undefined);
  const isHeldBack = viewed.run?.life === 'live' && viewed.run.paused && replay === undefined;
  return (
    <section
      aria-label="Timeline"
      className={`min-w-0 border-line2 border-t bg-bg ${replay === undefined ? '' : 'shadow-[inset_0_2px_0_var(--color-ink)]'}`}
    >
      <div className="flex min-h-12 min-w-0 items-center gap-3.5 border-line border-b px-3.5 py-1.5 small:flex-wrap small:gap-x-2.5 small:gap-y-1 small:px-2.5">
        <RunControls session={session} />
        <Button
          aria-label="Open Clock"
          className="flex-none cursor-pointer whitespace-nowrap border-0 bg-transparent p-0 font-medium font-mono text-[16px] text-ink tracking-[-0.03em]"
          onPress={() => session.open(builtInIds.clock)}
        >
          {viewed.clock === undefined ? NO_TIME : dayAndTime(viewed.clock)}
        </Button>
        {mode === undefined ? null : (
          <Pill small={true} tone={mode.tone}>
            {mode.words}
          </Pill>
        )}
        <span
          className={`min-w-0 flex-1 truncate text-[13px] mid:whitespace-normal small:basis-full ${isHeldBack ? 'text-amber' : 'text-text'}`}
        >
          {paceWords(viewed, replay)}
        </span>
        <HideReturned session={session} />
      </div>
      <Tracks
        ended={isEnded(viewed)}
        onPress={(press) => {
          leave();
          pressed(session, press);
        }}
        onSelect={({ node }) => session.select(node.ran)}
        timeline={timelineOf(viewed, hideReturned)}
      />
    </section>
  );
}
