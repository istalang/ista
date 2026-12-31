/**
 * The debugger's tree of what ran (docs/arch/playground.md, The run): the starts and the
 * contexts under what made each, with what each waits for beneath it. A row selects; a wait's
 * row leads to where it is answered: the clock's menu, the calls to answer, the context waited for.
 */

import {
  builtInIds,
  callAwaited,
  type EventOf,
  isPaused,
  sameRan,
  streamOf,
  type TimerStands,
  timerStands,
  trackOf,
  type WaitShown,
} from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Glyph } from '../../kit/blocks/badge.tsx';
import { Row, type RowTone } from '../../kit/blocks/row.tsx';
import { usePageState } from '../../kit/page-state.ts';
import { awaitedPlainly } from '../../kit/words/recorded.ts';
import { clockTime, dayAndTime, dayOf, yearOf } from '../../kit/words/times.ts';
import { awaitedWords } from '../../view/awaited/awaited-words.ts';
import { type BaseSession, isOverThere } from '../../view/base-session.ts';
import { useClockMenu } from '../../view/pace/clock-menu-open.ts';
import {
  hasReturned,
  hideReturnedKey,
  NOT_SAVED,
  nothingShown,
  type RanNode,
  ranTree,
  standingState,
  standingWords,
} from '../../view/ran.ts';
import { runEnd } from '../../view/run.ts';
import { callStanding } from '../shared/standing-words.ts';

const EVERYTHING = 'Everything';

interface WaitRow {
  readonly title: string;
  readonly end: string;
  readonly endTone: RowTone;
  readonly onPress: (() => void) | undefined;
}

const DUE_HELD = 'Due, held';
const DUE = 'Due';
const NEVER_WENT_OFF = 'Never went off';

/**
 * How a timer the clock reached is said at the place `session` looks at: held at the present alone,
 * which only a paused run says. Playing, it is about to go off; of a place gone by nothing kept
 * tells which it was.
 */
const dueWords = ({ now, looksBack }: Pick<BaseSession, 'now' | 'looksBack'>): string =>
  !looksBack && isPaused(now) ? DUE_HELD : DUE;

const timerEnds = {
  ahead: () => ({ end: 'Clock', endTone: 'wait' }),
  due: (session) => ({ end: dueWords(session), endTone: 'you' }),
  missed: () => ({ end: NEVER_WENT_OFF, endTone: 'mute' }),
} as const satisfies Record<
  TimerStands,
  (session: BaseSession) => Omit<WaitRow, 'title' | 'onPress'>
>;

/** What a wait's row leads to that the session does not open: the clock's menu, on the timeline. */
interface Leads {
  /** None where the clock can be moved no more. */
  readonly toClock: (() => void) | undefined;
}

/** The end of the row of a wait on a timer due at `until`, as that timer stands there. */
function timerRow(session: BaseSession, until: number, leads: Leads): Omit<WaitRow, 'title'> {
  return {
    ...timerEnds[timerStands(until, session.there.clock, isOverThere(session))](session),
    onPress: leads.toClock,
  };
}

/** Where an open call is answered, in a word: its stand-in, the person's panel, or the calls. */
function answeredIn(call: EventOf<'call'>): string {
  const standing = callStanding(call, false);
  if (standing.how === 'held') {
    return standing.words;
  }
  if (call.answerer?.kind === 'standIn') {
    return call.answerer.standIn;
  }
  return call.toAnswer ? 'To answer' : 'Calls';
}

function callRow(session: BaseSession, call: EventOf<'call'>): Omit<WaitRow, 'title'> {
  return {
    end: answeredIn(call),
    endTone: call.state === 'held' ? 'you' : 'wait',
    onPress: () => session.open(builtInIds.calls, call.call),
  };
}

/** Where a wait's row leads, and what stands at its end. */
function waitEnd(session: BaseSession, wait: WaitShown, leads: Leads): Omit<WaitRow, 'title'> {
  const open = callAwaited(wait);
  const call = open === undefined ? undefined : session.there.calls.get(open);
  if (wait.kind === 'timer') {
    return timerRow(session, wait.until, leads);
  }
  if (call !== undefined) {
    return callRow(session, call);
  }
  if (wait.kind !== 'instance') {
    return { end: '', endTone: 'mute', onPress: undefined };
  }
  const { instance } = wait;
  return {
    end: 'context',
    endTone: 'wait',
    onPress: () => session.select({ context: instance }),
  };
}

function waitRow(session: BaseSession, wait: WaitShown, leads: Leads): WaitRow {
  return { title: awaitedWords(session.there)(wait), ...waitEnd(session, wait, leads) };
}

/** When a wait began and, for a timer, when it ends: the day left out where it is today's. */
function sinceWords(wait: WaitShown, now: number): string {
  const year = yearOf(now);
  const since =
    dayOf(wait.since) === dayOf(now) ? clockTime(wait.since) : dayAndTime(wait.since, year);
  return `since ${since}${wait.kind === 'timer' ? `, until ${dayAndTime(wait.until, year)}` : ''}`;
}

/** What `node` waits for, a row each, leading to where it is answered. */
function Waits({
  session,
  node,
}: {
  readonly session: BaseSession;
  readonly node: RanNode;
}): ReactNode {
  const { ask: toClock } = useClockMenu(session);
  return node.standing.waits.map((wait) => {
    const row = waitRow(session, wait, { toClock });
    // The name and where it leads, as drawn (NextDebug): since when is the row's hint.
    const since = sinceWords(wait, session.there.clock ?? 0);
    return (
      <Row
        depth={node.depth + 1}
        end={row.end}
        endTone={row.endTone}
        glyph={<Glyph state="wait" />}
        key={`${wait.since}:${awaitedPlainly(wait)}:${wait.kind === 'timer' ? wait.timer : ''}`}
        mono={true}
        onPress={row.onPress}
        hint={`${row.title}, ${since}`}
        title={row.title}
        tone="mute"
      />
    );
  });
}

export function Contexts({
  session,
  none,
}: {
  readonly session: BaseSession;
  /** What to say while nothing has run. */
  readonly none: string;
}): ReactNode {
  // The tree is of the place looked at, as every panel is: what stood there, and nothing over yet.
  const { there } = session;
  const end = isOverThere(session) ? runEnd(there) : undefined;
  const [hideReturned] = usePageState<boolean>(hideReturnedKey, false);
  // A job selected is its context's row: its work is on that context's track.
  const selected = session.selection && trackOf(session.selection);
  const nodes = ranTree(there, hideReturned ? hasReturned : undefined, selected);
  if (nodes.length === 0) {
    return <Row title={nothingShown(there, none)} tone="mute" />;
  }
  return (
    <>
      <Row
        isCurrent={session.selection === undefined}
        isOn={session.selection === undefined}
        onPress={() => session.select(undefined)}
        title={EVERYTHING}
      />
      {nodes.map((node) => {
        const isOn = selected !== undefined && sameRan(node.ran, selected);
        const failed = node.standing.state === 'failed';
        return (
          <div key={streamOf(node.ran)}>
            <Row
              depth={node.depth}
              end={standingWords(node.standing, end)}
              endTone={failed ? 'fail' : 'mute'}
              glyph={
                <Glyph
                  square={node.isStart}
                  state={standingState(node.standing, end !== undefined)}
                />
              }
              isCurrent={isOn}
              isOn={isOn}
              onPress={() => session.select(node.ran)}
              title={node.words}
              value={node.isStart ? NOT_SAVED : node.ownName}
            />
            <Waits node={node} session={session} />
          </div>
        );
      })}
    </>
  );
}
