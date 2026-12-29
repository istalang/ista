/**
 * To answer (docs/work/playground/design.md §4.1): the calls nothing answers, each waiting for
 * the person, with the form to answer one (answer-form.tsx).
 *
 * After the run ended it is read only: the calls stay, as never answered.
 */

import type { ReactNode } from 'react';
import { Badge } from '../../kit/blocks/badge.tsx';
import { Button } from '../../kit/blocks/button.tsx';
import { Blocks, Card, Empty, PanelHead } from '../../kit/blocks/layout.tsx';
import { Item, List } from '../../kit/blocks/list.tsx';
import { usePageState } from '../../kit/page-state.ts';
import { dayAndTime, span, yearOf } from '../../kit/words/times.ts';
import type { BaseSession } from '../../view/base-session.ts';
import { openCalls } from '../../view/calls.ts';
import { callWords, endedWords, isEnded } from '../../view/run.ts';
import { askedWords, describedOf, externOf } from '../shared/call-values.ts';
import { Elsewhere, RanLink, SiteLink } from '../shared/links.tsx';
import { mayHaveMoved } from '../shared/sites.ts';
import { AnswerForm } from './answer-form.tsx';

const minute = 60_000;

/** Why there is nothing to answer, as the run stands. */
function emptyWhy({ viewed }: BaseSession, elsewhere: number): string {
  if (viewed.starts.size === 0 && viewed.contexts.size === 0) {
    return 'Nothing has run yet. When the program makes a call that can wait and nothing answers it, the call lands here.';
  }
  if (elsewhere > 0) {
    return 'This context has no open call here.';
  }
  return isEnded(viewed)
    ? 'The program ended with nothing left open.'
    : 'Every open call is being answered by a stand-in, or belongs to another panel.';
}

const ANSWER = 'Answer';
const NEVER = 'Never answered';
const ANSWERING = 'You are answering';
const NOBODY = 'Nobody yet';

export function ToAnswer({ session }: { readonly session: BaseSession }): ReactNode {
  const { viewed } = session;
  const { inside, elsewhere } = openCalls(viewed);
  const [answering, setAnswering] = usePageState<number | undefined>('answer:open', undefined);
  const ended = isEnded(viewed);
  const described = describedOf(viewed);
  const now = viewed.clock ?? 0;
  return (
    <>
      <PanelHead
        about="Calls that can wait, and that nothing answers."
        ended={endedWords(viewed)}
        moved={mayHaveMoved(viewed)}
        title="To answer"
      />
      <div className="min-h-0 flex-1 overflow-auto">
        <Blocks>
          {inside.map((call) => {
            const mine = !ended && answering === call.call;
            const waited = now - call.asked;
            const canAnswer = !(mine || ended);
            const standing = mine ? ANSWERING : NOBODY;
            return (
              <div className="flex flex-col gap-3.5" key={call.call}>
                <Card>
                  <List>
                    <Item
                      actions={
                        canAnswer ? (
                          <Button onPress={() => setAnswering(call.call)} tone="you">
                            {ANSWER}
                          </Button>
                        ) : undefined
                      }
                      badge={
                        ended ? (
                          <Badge tone="off">{NEVER}</Badge>
                        ) : (
                          <Badge tone="held">{standing}</Badge>
                        )
                      }
                      code={askedWords(call, described)}
                      links={
                        <>
                          <SiteLink session={session} site={call.site} />
                          <RanLink ran={call.by} session={session} />
                        </>
                      }
                      mono={true}
                      number={String(call.call)}
                      sub={`Since ${dayAndTime(call.asked, yearOf(now))}${waited >= minute ? `, ${span(waited)} ago` : ''}`}
                      title={callWords(call)}
                    />
                  </List>
                </Card>
                {mine ? (
                  <AnswerForm
                    call={call}
                    extern={externOf(call, described)}
                    onClose={() => setAnswering(undefined)}
                    session={session}
                  />
                ) : null}
              </div>
            );
          })}
          {inside.length === 0 ? (
            <Empty title="Nothing to answer" why={emptyWhy(session, elsewhere)} />
          ) : null}
          <Elsewhere count={elsewhere} session={session} what="to answer" />
        </Blocks>
      </div>
    </>
  );
}
