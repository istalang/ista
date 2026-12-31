/**
 * The debugger's tree of what ran (docs/arch/playground.md, The run): the starts and the
 * contexts under what made each, with what each waits for beneath it. A row selects; a wait's
 * row leads to where it is answered: the clock, the calls to answer, the context waited for.
 */

import {
  callAwaited,
  type EventOf,
  sameRan,
  streamOf,
  type TimerDue,
  timersOf,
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
import {
  hideReturnedKey,
  NOT_SAVED,
  nothingShown,
  type RanNode,
  ranTree,
  standingState,
  standingWords,
} from '../../view/ran.ts';
import { runEnd } from '../../view/run.ts';
import { builtInIds } from '../built-in-ids.ts';
import { callStanding, DUE_HELD, NEVER_WENT_OFF } from '../shared/standing-words.ts';

const EVERYTHING = 'Everything';

interface WaitRow {
  readonly title: string;
  readonly end: string;
  readonly endTone: RowTone;
  readonly onPress: (() => void) | undefined;
}

const timerEnds = {
  ahead: { end: 'Clock', endTone: 'wait' },
  due: { end: DUE_HELD, endTone: 'you' },
  missed: { end: NEVER_WENT_OFF, endTone: 'mute' },
} as const satisfies Record<TimerDue['stands'], Omit<WaitRow, 'title' | 'onPress'>>;

/** The end of the row of the wait `wait` on a timer, as that timer stands there. */
function timerRow(session: BaseSession, wait: WaitShown): Omit<WaitRow, 'title'> {
  const timer = timersOf(session.there, isOverThere(session)).find((each) => each.wait === wait);
  return {
    ...timerEnds[timer?.stands ?? 'ahead'],
    onPress: () => session.open(builtInIds.clock),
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
    onPress: () => session.open(call.toAnswer ? builtInIds.answer : builtInIds.calls, call.call),
  };
}

/** Where a wait's row leads, and what stands at its end. */
function waitEnd(session: BaseSession, wait: WaitShown): Omit<WaitRow, 'title'> {
  const open = callAwaited(wait);
  const call = open === undefined ? undefined : session.there.calls.get(open);
  if (wait.kind === 'timer') {
    return timerRow(session, wait);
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

function waitRow(session: BaseSession, wait: WaitShown): WaitRow {
  return { title: awaitedWords(session.there)(wait), ...waitEnd(session, wait) };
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
  return node.standing.waits.map((wait) => {
    const row = waitRow(session, wait);
    return (
      <Row
        depth={node.depth + 1}
        end={row.end}
        endTone={row.endTone}
        glyph={<Glyph state="wait" />}
        key={`${wait.since}:${awaitedPlainly(wait)}:${wait.kind === 'timer' ? wait.timer : ''}`}
        mono={true}
        onPress={row.onPress}
        fit="cutTitle"
        title={row.title}
        tone="mute"
        value={sinceWords(wait, session.there.clock ?? 0)}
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
  const [hideReturned] = usePageState(hideReturnedKey, false);
  const nodes = ranTree(there, hideReturned, session.selection);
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
        const isOn = sameRan(node.ran, session.selection);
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
