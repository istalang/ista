/**
 * To answer, the first section of Calls (docs/arch/playground-plugins.md): the calls nothing
 * answers, each waiting for the person, one of them with the form to answer it (answer-form.tsx).
 *
 * - **One is being answered at a time:** the one a person chose, else the one the panel was
 *   opened at, else the oldest that still waits; so a call alone has its form at once, and the
 *   next gets it when that one is answered.
 * - **After the run ended it is read only:** the calls stay, as never answered.
 * - **Of a place gone by** it lists what waited then. A call that waited then has no form, unless
 *   it still waits now: an answer is given now.
 */

import type { EventOf } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Badge } from '../../kit/blocks/badge.tsx';
import { Button } from '../../kit/blocks/button.tsx';
import { CallItem } from '../../kit/blocks/lists/call-item.tsx';
import { List } from '../../kit/blocks/lists/list.tsx';
import { useChosenUntil } from '../../kit/page-state.ts';
import { dayAndTime, durations, span, yearOf } from '../../kit/words/times.ts';
import { type BaseSession, isOverThere } from '../../view/base-session.ts';
import { waitsNow } from '../../view/calls.ts';
import { callWords } from '../../view/run.ts';
import { callStanding } from '../shared/standing-words.ts';
import { AnswerForm } from './answer-form.tsx';
import { askedWords, externOf } from './call-values.ts';

type Call = EventOf<'call'>;

const ANSWER = 'Answer';

/** A call left for the person, with the form to answer it while it is the one being answered. */
function Waiting({
  session,
  call,
  isAnswered,
  onAnswer,
}: {
  readonly session: BaseSession;
  readonly call: Call;
  /** Whether it is the one being answered. */
  readonly isAnswered: boolean;
  readonly onAnswer: () => void;
}): ReactNode {
  const { there } = session;
  const over = isOverThere(session);
  const now = there.clock ?? 0;
  const waited = now - call.asked;
  const standing = callStanding(call, over);
  return (
    <CallItem
      actions={
        waitsNow(session.now, call) && !isAnswered ? (
          <Button onPress={onAnswer} tone="you">
            {ANSWER}
          </Button>
        ) : undefined
      }
      badge={
        // Listed here only while nobody answered: open, or never answered once the run is over.
        standing.how === 'answered' ? undefined : (
          <Badge tone={over ? 'off' : 'held'}>{standing.words}</Badge>
        )
      }
      call={call}
      code={askedWords(call, session.manifest)}
      session={session}
      sub={`Since ${dayAndTime(call.asked, yearOf(now))}${waited >= durations.minutes ? `, ${span(waited)} ago` : ''}`}
      title={callWords(call)}
    >
      {isAnswered ? (
        <AnswerForm call={call} extern={externOf(call, session.manifest)} session={session} />
      ) : null}
    </CallItem>
  );
}

/** The calls left for the person, `open`, oldest first. */
export function ToAnswer({
  session,
  open,
}: {
  readonly session: BaseSession;
  readonly open: readonly Call[];
}): ReactNode {
  const { item, now } = session;
  const [chosen, choose] = useChosenUntil<number>('calls:answering', item);
  const answering = [chosen, item, ...open.map(({ call }) => call)].find(
    (call): call is number => typeof call === 'number' && waitsNow(now, { call }),
  );
  return (
    <List inset={true}>
      {open.map((call) => (
        <Waiting
          call={call}
          isAnswered={answering === call.call}
          key={call.call}
          onAnswer={() => choose(call.call)}
          session={session}
        />
      ))}
    </List>
  );
}
