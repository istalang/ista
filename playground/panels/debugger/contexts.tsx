/**
 * The debugger's tree of what ran (docs/arch/playground.md, The run): the starts and the
 * contexts under what made each, with what each waits for beneath it. A row selects; a wait's
 * row leads to where it is answered: the clock, the calls to answer, the context waited for.
 */

import {
  type EventOf,
  type RanBy,
  runThere,
  sameRan,
  streamOf,
  type WaitShown,
} from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Glyph } from '../../kit/blocks/badge.tsx';
import { Row, type RowTone } from '../../kit/blocks/row.tsx';
import { usePageState } from '../../kit/page-state.ts';
import { clockTime, dayAndTime, dayOf, yearOf } from '../../kit/words/times.ts';
import { awaitedWords } from '../../view/awaited/awaited-words.ts';
import type { BaseSession } from '../../view/base-session.ts';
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
import { timerOf } from '../../view/timers.ts';
import { builtInIds } from '../built-in-ids.ts';
import { callStanding, DUE_HELD } from '../shared/standing-words.ts';

const EVERYTHING = 'Everything';

interface WaitRow {
  readonly title: string;
  readonly end: string;
  readonly endTone: RowTone;
  readonly onPress: (() => void) | undefined;
}

function timerRow(session: BaseSession, ran: RanBy, wait: WaitShown): Omit<WaitRow, 'title'> {
  const isHeld = timerOf(session.viewed, ran, wait)?.due === true;
  return {
    end: isHeld ? DUE_HELD : 'Clock',
    endTone: isHeld ? 'you' : 'wait',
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
function waitEnd(session: BaseSession, ran: RanBy, wait: WaitShown): Omit<WaitRow, 'title'> {
  const call = wait.call === undefined ? undefined : session.viewed.calls.get(wait.call);
  if (wait.kind === 'timer') {
    return timerRow(session, ran, wait);
  }
  if (call !== undefined) {
    return callRow(session, call);
  }
  const { instance } = wait;
  if (instance === undefined) {
    return { end: '', endTone: 'mute', onPress: undefined };
  }
  return {
    end: 'context',
    endTone: 'wait',
    onPress: () => session.select({ context: instance }),
  };
}

function waitRow(session: BaseSession, ran: RanBy, wait: WaitShown): WaitRow {
  return { title: awaitedWords(session.viewed)(wait), ...waitEnd(session, ran, wait) };
}

/** When a wait began and, for a timer, when it ends: the day left out where it is today's. */
function sinceWords(wait: WaitShown, now: number): string {
  const year = yearOf(now);
  const since =
    dayOf(wait.since) === dayOf(now) ? clockTime(wait.since) : dayAndTime(wait.since, year);
  return `since ${since}${wait.until === undefined ? '' : `, until ${dayAndTime(wait.until, year)}`}`;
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
    const row = waitRow(session, node.ran, wait);
    return (
      <Row
        depth={node.depth + 1}
        end={row.end}
        endTone={row.endTone}
        glyph={<Glyph state="wait" />}
        key={`${wait.kind}:${wait.since}:${wait.call ?? wait.until ?? wait.instance ?? ''}`}
        mono={true}
        onPress={row.onPress}
        title={row.title}
        tone="mute"
        value={sinceWords(wait, session.viewed.clock ?? 0)}
      />
    );
  });
}

export function Contexts({
  session: present,
  none,
}: {
  readonly session: BaseSession;
  /** What to say while nothing has run. */
  readonly none: string;
}): ReactNode {
  // The tree is of the place looked at, as every panel is: what stood there, and nothing over yet.
  const session = { ...present, viewed: { ...present.viewed, ...runThere(present.viewed) } };
  const { viewed } = session;
  const end = viewed.position === undefined ? runEnd(viewed) : undefined;
  const [hideReturned] = usePageState(hideReturnedKey, false);
  const nodes = ranTree(viewed, hideReturned, viewed.selection);
  if (nodes.length === 0) {
    return <Row title={nothingShown(viewed, none)} tone="mute" />;
  }
  return (
    <>
      <Row
        isCurrent={viewed.selection === undefined}
        isOn={viewed.selection === undefined}
        onPress={() => session.select(undefined)}
        title={EVERYTHING}
      />
      {nodes.map((node) => {
        const isOn = sameRan(node.ran, viewed.selection);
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
