/**
 * To answer (docs/arch/playground-plugins.md): the calls nothing answers, each waiting for
 * the person, with the form to answer one (answer-form.tsx), and under them the calls the person
 * answered, each with its answer and when it was given, newest first.
 *
 * - **After the run ended it is read only:** the calls stay, as never answered.
 * - **Of a place gone by** it lists what waited and what had been answered by then. A call that
 *   waited then has no form, unless it still waits now: an answer is given now.
 */

import { counted, type EventOf } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Badge } from '../../kit/blocks/badge.tsx';
import { Button } from '../../kit/blocks/button.tsx';
import { Card, Empty, Heading, Panel } from '../../kit/blocks/layout.tsx';
import { CallLink, Elsewhere, RanLink } from '../../kit/blocks/links.tsx';
import { Item, List } from '../../kit/blocks/list.tsx';
import { usePageState } from '../../kit/page-state.ts';
import { mayHaveMoved } from '../../kit/words/sites.ts';
import { dayAndTime, durations, span, yearOf } from '../../kit/words/times.ts';
import { type BaseSession, endedThere, isOverThere } from '../../view/base-session.ts';
import { answeredCalls, openCalls, waitsNow } from '../../view/calls.ts';
import { callWords } from '../../view/run.ts';
import { CallRow } from '../shared/call-row.tsx';
import { askedWords, externOf } from '../shared/call-values.ts';
import { callStanding } from '../shared/standing-words.ts';
import { AnswerForm } from './answer-form.tsx';

type Call = EventOf<'call'>;

const ANSWERED = 'Answered';

/** Why there is nothing to answer, as the run stood. */
function emptyWhy(session: BaseSession, elsewhere: number): string {
  const { there } = session;
  if (there.starts.size === 0 && there.contexts.size === 0) {
    return 'Nothing has run yet. When the program makes a call that can wait and nothing answers it, the call lands here.';
  }
  if (elsewhere > 0) {
    return 'This context has no open call here.';
  }
  if (isOverThere(session)) {
    return 'The program ended with nothing left open.';
  }
  const anyOpen = [...there.calls.values()].some(
    ({ state }) => state === 'open' || state === 'held',
  );
  return anyOpen
    ? 'Every open call is being answered by a stand-in, or belongs to another panel.'
    : 'No call waits for an answer here.';
}

const ANSWER = 'Answer';
const ANSWERING = 'You are answering';

/** A call left for the person, with the form to answer it while it is the one being answered. */
function Waiting({
  session,
  call,
  answering: [answering, setAnswering],
}: {
  readonly session: BaseSession;
  readonly call: Call;
  readonly answering: readonly [number | undefined, (call: number | undefined) => void];
}): ReactNode {
  const { there } = session;
  const over = isOverThere(session);
  const isOpenNow = waitsNow(session.now, call);
  const mine = isOpenNow && answering === call.call;
  const now = there.clock ?? 0;
  const waited = now - call.asked;
  const standing = callStanding(call, over);
  // Listed here only while nobody answered: open, or never answered once the run is over.
  const unanswered = standing.how === 'answered' ? undefined : standing.words;
  const words = mine ? ANSWERING : unanswered;
  return (
    <div className="flex flex-col gap-3.5">
      <Card>
        <List>
          <Item
            actions={
              isOpenNow && !mine ? (
                <Button onPress={() => setAnswering(call.call)} tone="you">
                  {ANSWER}
                </Button>
              ) : undefined
            }
            badge={<Badge tone={over ? 'off' : 'held'}>{words}</Badge>}
            code={askedWords(call, session.manifest)}
            links={
              <>
                <CallLink call={call} session={session} />
                <RanLink ran={call.by} session={session} />
              </>
            }
            mono={true}
            number={String(call.call)}
            on={session.item === call.call}
            sub={`Since ${dayAndTime(call.asked, yearOf(now))}${waited >= durations.minutes ? `, ${span(waited)} ago` : ''}`}
            title={callWords(call)}
          />
        </List>
      </Card>
      {mine ? (
        <AnswerForm
          call={call}
          extern={externOf(call, session.manifest)}
          onClose={() => setAnswering(undefined)}
          session={session}
        />
      ) : null}
    </div>
  );
}

export function ToAnswer({ session }: { readonly session: BaseSession }): ReactNode {
  const { there } = session;
  const { inside, elsewhere } = openCalls(there);
  const answered = answeredCalls(there);
  const answering = usePageState<number | undefined>('answer:open', undefined);
  return (
    <Panel
      about="Calls that can wait, and that nothing answers."
      ended={endedThere(session)}
      moved={mayHaveMoved(there)}
      title="To answer"
    >
      {inside.map((call) => (
        <Waiting answering={answering} call={call} key={call.call} session={session} />
      ))}
      {inside.length === 0 ? (
        <Empty title="Nothing to answer" why={emptyWhy(session, elsewhere)} />
      ) : null}
      {answered.length === 0 ? null : (
        <>
          <Heading badge={<Badge tone="off">{counted(answered.length, 'call')}</Badge>}>
            {ANSWERED}
          </Heading>
          <Card>
            <List>
              {answered.map((call) => (
                <CallRow call={call} key={call.call} session={session} />
              ))}
            </List>
          </Card>
        </>
      )}
      <Elsewhere count={elsewhere} session={session} what="to answer" />
    </Panel>
  );
}
