/**
 * The debugger's tree of what ran (docs/work/playground/design.md §4.2): the starts and the
 * contexts under what made each, with what each waits for beneath it. A row selects; a wait's
 * row leads to where it is answered: the clock, the calls to answer, the context waited for.
 */

import { type EventOf, sameRan, type WaitShown } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Glyph } from '../../kit/blocks/badge.tsx';
import { Row, type RowTone } from '../../kit/blocks/row.tsx';
import { usePageState } from '../../kit/page-state.ts';
import { clockTime, dayAndTime, dayOf, yearOf } from '../../kit/words/times.ts';
import type { BaseSession } from '../shared/base-session.ts';
import { builtInIds } from '../shared/built-in-ids.ts';
import { glyphOf, hideReturnedKey, ranTree, standingWords } from '../shared/ran-tree.ts';
import { callWords, isEnded } from '../shared/run-words.ts';

interface WaitRow {
  readonly title: string;
  readonly end: string;
  readonly endTone: RowTone;
  readonly onPress: (() => void) | undefined;
}

function timerRow(session: BaseSession, wait: WaitShown): WaitRow {
  const isHeld = session.viewed.timers.some(({ at, due }) => due && at === wait.until);
  return {
    title: 'a timer',
    end: isHeld ? 'Due, held' : 'Clock',
    endTone: isHeld ? 'amber' : 'ice',
    onPress: () => session.open(builtInIds.clock),
  };
}

/** Where an open call is answered, in a word: its stand-in, the person's panel, or the calls. */
function answeredIn(call: EventOf<'call'>): string {
  if (call.state === 'held') {
    return 'Answered, held';
  }
  if (call.answerer?.kind === 'standIn') {
    return call.answerer.standIn;
  }
  return call.toAnswer ? 'To answer' : 'Calls';
}

function callRow(session: BaseSession, call: EventOf<'call'>): WaitRow {
  return {
    title: `call ${callWords(call)}`,
    end: answeredIn(call),
    endTone: call.state === 'held' ? 'amber' : 'ice',
    onPress: () => session.open(call.toAnswer ? builtInIds.answer : builtInIds.calls, call.call),
  };
}

function waitRow(session: BaseSession, wait: WaitShown): WaitRow {
  const call = wait.call === undefined ? undefined : session.viewed.calls.get(wait.call);
  if (wait.kind === 'timer') {
    return timerRow(session, wait);
  }
  if (call !== undefined) {
    return callRow(session, call);
  }
  const { instance } = wait;
  if (instance === undefined) {
    const title = wait.kind === 'job' ? 'a job' : 'something outside';
    return { title, end: '', endTone: 'mute', onPress: undefined };
  }
  return {
    title: `context ${instance}`,
    end: 'context',
    endTone: 'ice',
    onPress: () => session.select({ context: instance }),
  };
}

/** When a wait began and, for a timer, when it ends: the day left out where it is today's. */
function sinceWords(wait: WaitShown, now: number): string {
  const year = yearOf(now);
  const since =
    dayOf(wait.since) === dayOf(now) ? clockTime(wait.since) : dayAndTime(wait.since, year);
  return `since ${since}${wait.until === undefined ? '' : `, until ${dayAndTime(wait.until, year)}`}`;
}

const NOT_SAVED = 'not saved';
const EVERYTHING = 'Everything';

export function Contexts({
  session,
  none,
}: {
  readonly session: BaseSession;
  /** What to say while nothing has run. */
  readonly none: string;
}): ReactNode {
  const { viewed } = session;
  const [hideReturned] = usePageState(hideReturnedKey, false);
  const nodes = ranTree(viewed, hideReturned, viewed.selection);
  const ended = isEnded(viewed);
  const now = viewed.clock ?? 0;
  if (nodes.length === 0) {
    return <Row title={none} tone="mute" />;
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
          <div key={`${node.isStart ? 'start' : 'context'}:${node.standing.name}`}>
            <Row
              depth={node.depth}
              end={standingWords(node, ended)}
              endTone={failed ? 'err' : 'mute'}
              glyph={<Glyph square={node.isStart} state={glyphOf(node, ended)} />}
              isCurrent={isOn}
              isOn={isOn}
              onPress={() => session.select(node.ran)}
              title={node.words}
              value={node.isStart ? NOT_SAVED : undefined}
            />
            {node.standing.waits.map((wait) => {
              const row = waitRow(session, wait);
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
                  value={sinceWords(wait, now)}
                />
              );
            })}
          </div>
        );
      })}
    </>
  );
}
