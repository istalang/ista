/**
 * Calls (docs/arch/playground-plugins.md): every call to the outside, newest first, under the
 * module that answers it, each with what was asked, what came back and who answered.
 *
 * A row is the one every list of calls draws (shared/call-row.tsx); what it leads to is this
 * panel's: the form of a call left for the person, or the panel its stand-in shows it in.
 */

import type { EventOf, Viewed } from '@istalang/ista/playground';
import { counted, panelKey, things } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Badge } from '../../kit/blocks/badge.tsx';
import { Button } from '../../kit/blocks/button.tsx';
import { Card, Empty, Heading, Panel } from '../../kit/blocks/layout.tsx';
import { Elsewhere } from '../../kit/blocks/links.tsx';
import { List } from '../../kit/blocks/list.tsx';
import { mayHaveMoved } from '../../kit/words/sites.ts';
import type { BaseSession } from '../../view/base-session.ts';
import { hasRan } from '../../view/ran.ts';
import { endedWords, isEnded } from '../../view/run.ts';
import { builtInIds } from '../built-in-ids.ts';
import { CallRow } from '../shared/call-row.tsx';
import { callsMade, grouped } from './calls-made.ts';

type Call = EventOf<'call'>;

const OPEN_IN = 'Open in To answer';

/** The panel of its stand-in's that shows `call`, where the stand-in named one: its key and title. */
function shownIn(
  call: Call,
  { standIns }: Viewed,
): { readonly key: string; readonly title: string } | undefined {
  const { answerer, words } = call;
  const standIn = answerer?.kind === 'standIn' ? standIns.get(answerer.standIn) : undefined;
  const panel = standIn?.panels.find(({ id }) => id === words?.panel);
  return standIn === undefined || panel === undefined
    ? undefined
    : { key: panelKey(standIn.standIn, panel.id), title: panel.title };
}

function actionOf(call: Call, session: BaseSession): ReactNode {
  const { viewed } = session;
  if (call.state === 'open' && call.toAnswer && !isEnded(viewed)) {
    return <Button onPress={() => session.open(builtInIds.answer, call.call)}>{OPEN_IN}</Button>;
  }
  const panel = shownIn(call, viewed);
  return panel === undefined ? undefined : (
    <Button onPress={() => session.open(panel.key, call.call)}>{`See in ${panel.title}`}</Button>
  );
}

export function Calls({ session }: { readonly session: BaseSession }): ReactNode {
  const { viewed, there } = session;
  const { inside, elsewhere } = callsMade(there);
  const hasRun = hasRan(viewed);
  return (
    <Panel
      about="Every call to the outside, newest first, under the module that answers it."
      ended={endedWords(viewed)}
      moved={mayHaveMoved(viewed)}
      title="Calls"
    >
      {grouped(inside, viewed).map(({ host, title, noun, calls }) => (
        <div className="flex flex-col gap-3.5" key={host ?? ''}>
          <Heading badge={<Badge tone="off">{counted(calls.length, noun)}</Badge>}>{title}</Heading>
          <Card>
            <List>
              {calls.map((call) => (
                <CallRow
                  actions={actionOf(call, session)}
                  call={call}
                  key={call.call}
                  session={session}
                />
              ))}
            </List>
          </Card>
        </div>
      ))}
      {inside.length === 0 ? (
        <Empty
          title="No calls yet"
          why={
            hasRun
              ? 'This context has not called the outside.'
              : 'Nothing has run. Each call appears here with what was asked, what came back and who answered.'
          }
        />
      ) : null}
      <Elsewhere count={elsewhere} session={session} what={things(elsewhere, 'call')} />
    </Panel>
  );
}
