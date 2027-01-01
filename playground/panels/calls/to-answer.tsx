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
import { Button } from '../../kit/blocks/buttons/button.tsx';
import { List } from '../../kit/blocks/lists/list.tsx';
import { useChosenUntil } from '../../kit/page-state.ts';
import type { BaseSession } from '../../view/base-session.ts';
import { waitsNow } from '../../view/calls.ts';
import { AnswerForm } from './answer-form.tsx';
import { CallRow } from './call-row.tsx';
import { externOf } from './call-values.ts';

type Call = EventOf<'call'>;

const ANSWER = 'Answer';

/** The calls left for the person, `open`, oldest first. */
export function ToAnswer({
  session,
  open,
}: {
  readonly session: BaseSession;
  readonly open: readonly Call[];
}): ReactNode {
  const { item, now, opening } = session;
  // Until the next opening at a call, the same call or another: the opening leads, not its value.
  const [chosen, choose] = useChosenUntil<number>(
    'calls:answering',
    item === undefined ? undefined : opening,
  );
  const answering = [chosen, item, ...open.map(({ call }) => call)].find(
    (call): call is number => typeof call === 'number' && waitsNow(now, { call }),
  );
  return (
    <List inset={true}>
      {open.map((call) => (
        <CallRow
          actions={
            waitsNow(now, call) && answering !== call.call ? (
              <Button onPress={() => choose(call.call)} tone="you">
                {ANSWER}
              </Button>
            ) : undefined
          }
          call={call}
          key={call.call}
          session={session}
        >
          {answering === call.call ? (
            <AnswerForm call={call} extern={externOf(call, session.manifest)} session={session} />
          ) : null}
        </CallRow>
      ))}
    </List>
  );
}
