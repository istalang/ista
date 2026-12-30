/**
 * The timeline at the foot of the page (docs/arch/playground.md, Pacing, Stepping): the run's
 * controls (controls/), its clock, the pace in a word and a line, and the tracks
 * (tracks.tsx).
 *
 * - **Playing or paused, nothing between.** Play lets answers and due timers through as they
 *   come; paused, a step lets through what it takes to get where it goes.
 * - **At the newest place the pace is the run's,** never a replay; before it, the clock says the
 *   time of the place looked at.
 * - **A press on a mark of the past looks at it:** the page stands there, as it was then.
 * - **A press on a held mark lets the next in order through,** whichever mark it was, and says
 *   which went: the order is the session's, never the person's pick.
 */

import { runThere } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Button } from 'react-aria-components';
import { Pill, type PillTone, Tick } from '../../kit/blocks/badge.tsx';
import { usePageState } from '../../kit/page-state.ts';
import { dayAndTime } from '../../kit/words/times.ts';
import { builtInIds } from '../../panels/built-in-ids.ts';
import { type BaseSession, tell } from '../../view/base-session.ts';
import { intoLibrariesKey, lookBack, lookedAt, REPLAY } from '../../view/history/position.ts';
import { AT_BREAKPOINT, isAtHit } from '../../view/pace/breakpoints.ts';
import { PAUSED } from '../../view/pace/pace.ts';
import { hideReturnedKey, nothingShown } from '../../view/ran.ts';
import { runEnd } from '../../view/run.ts';
import type { CodeLooked } from '../code/code-looked.ts';
import { Edge } from '../layout/edge.tsx';
import { RunControls } from './controls/run-controls.tsx';
import { nextWords, paceWords, stoodWords } from './pace-words.ts';
import { usePlaces } from './places-asked.ts';
import { seekOver } from './seek.ts';
import { type MarkPress, timelineOf } from './timeline-model.ts';
import { Tracks } from './tracks.tsx';

const HIDE = 'Hide returned';
const INTO_LIBRARIES = 'Step into libraries';
const NOTHING = 'Nothing has run yet';
const NO_TIME = '--:--';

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
  if (isLooking && !(run?.life === 'live' && !run.paused)) {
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
  session.look(undefined);
  if (press.kind === 'moveTo') {
    tell(session, { kind: 'clock', move: { timer: press.timer } });
  } else {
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
      className="flex cursor-pointer items-center gap-2 whitespace-nowrap border-0 bg-transparent p-1 text-[13px] text-mute hover:text-ink small:hidden"
      onPress={() => onChange(!on)}
    >
      <Tick on={on} />
      {title}
    </Button>
  );
}

/** Whether a step into stops at a library's lines; offered where the program links one. */
function IntoLibraries({ session }: { readonly session: BaseSession }): ReactNode {
  const [on, setOn] = usePageState(intoLibrariesKey, false);
  const links = session.now.build?.taken?.files?.some(({ whose }) => whose === 'library');
  return links === true ? <Ticked on={on} onChange={setOn} title={INTO_LIBRARIES} /> : null;
}

function HideReturned({ session }: { readonly session: BaseSession }): ReactNode {
  const { starts, contexts } = session.now;
  const [hideReturned, setHideReturned] = usePageState(hideReturnedKey, false);
  const hasReturned = [...starts.values(), ...contexts.values()].some(
    ({ state }) => state === 'returned',
  );
  return hasReturned ? <Ticked on={hideReturned} onChange={setHideReturned} title={HIDE} /> : null;
}

export function TimelineBar({
  session,
  code,
}: {
  readonly session: BaseSession;
  readonly code: CodeLooked;
}): ReactNode {
  const { now } = session;
  const [hideReturned] = usePageState(hideReturnedKey, false);
  const [libraries] = usePageState(intoLibrariesKey, false);
  const places = usePlaces(session, libraries);
  const timeline = timelineOf(now, places, hideReturned);
  const replayed = lookedAt(now);
  const whose = replayed?.ran ?? now.selection;
  const said = whose === undefined ? 'The newest' : stoodWords(now, whose, code);
  const mode = modeOf(session, replayed !== undefined);
  const isHeldBack = now.run?.life === 'live' && now.run.paused && replayed === undefined;
  const { clock: time } = runThere(now);
  return (
    <section
      aria-label="Timeline"
      className={`relative min-w-0 border-line2 border-t bg-bg ${replayed === undefined ? '' : 'shadow-[inset_0_2px_0_var(--color-ink)]'}`}
    >
      <Edge part="timeline" />
      <div className="flex min-h-12 min-w-0 items-center gap-3.5 border-line border-b px-3.5 py-1.5 mid:flex-wrap small:gap-x-2.5 small:gap-y-1 small:px-2.5">
        <RunControls places={places} session={session} />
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
          className={`min-w-0 flex-1 truncate text-[13px] mid:order-last mid:basis-full ${isHeldBack ? 'text-amber' : 'text-text'}`}
        >
          {paceWords(now, replayed, code)}
        </span>
        <IntoLibraries session={session} />
        <HideReturned session={session} />
      </div>
      <Tracks
        end={runEnd(now)}
        none={nothingShown(now, NOTHING)}
        onPress={(press) => pressed(session, press)}
        onSelect={({ node }) => session.select(node.ran)}
        said={said}
        seek={seekOver(session, timeline.layout, libraries)}
        timeline={timeline}
      />
    </section>
  );
}
