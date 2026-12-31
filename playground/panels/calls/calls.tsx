/**
 * Calls (docs/arch/playground-plugins.md): every call to the outside, in two sections: those
 * left for the person to answer (to-answer.tsx), then the rest, newest first, each with what was
 * asked, what came back and who answered.
 *
 * - **The icon counts what is left for the person** (calls-made.ts), not every call made: it
 *   asks for attention while one can be answered.
 * - **A call answered leads to the panel its stand-in shows it in,** where the stand-in named one.
 * - **Opened at a call, the section holding it is unfolded** (the kit's `Section`, `led`).
 */

import type { EventOf, Viewed } from '@istalang/ista/playground';
import { panelKey, things } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Button } from '../../kit/blocks/button.tsx';
import { Section } from '../../kit/blocks/fold/fold.tsx';
import { Aside } from '../../kit/blocks/layout.tsx';
import { Elsewhere } from '../../kit/blocks/links.tsx';
import { List } from '../../kit/blocks/lists/list.tsx';
import { Row } from '../../kit/blocks/row.tsx';
import type { BaseSession } from '../../view/base-session.ts';
import { openCalls } from '../../view/calls.ts';
import { PlacePanel } from '../shared/place-panel.tsx';
import { CallRow } from './call-row.tsx';
import { callsAnswered, callsMade } from './calls-made.ts';
import { ToAnswer } from './to-answer.tsx';

type Call = EventOf<'call'>;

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
  const panel = shownIn(call, session.there);
  return panel === undefined ? undefined : (
    <Button onPress={() => session.open(panel.key, call.call)}>{`See in ${panel.title}`}</Button>
  );
}

export function Calls({ session }: { readonly session: BaseSession }): ReactNode {
  const { there } = session;
  const made = callsMade(there);
  const open = openCalls(there).inside;
  const answered = callsAnswered(made.inside);
  // Led by the opening itself, not the call it names: opened again at the same call, a section
  // folded since is unfolded again.
  const ledIn = (calls: readonly Call[]) =>
    calls.some(({ call }) => call === session.item) ? session.now.opened : undefined;
  return (
    <PlacePanel of="sections" session={session} title="Calls">
      <Section count={open.length} led={ledIn(open)} name="calls:toAnswer" title="To answer">
        {open.length === 0 ? (
          <Row title="Nothing to answer" tone="mute" />
        ) : (
          <ToAnswer open={open} session={session} />
        )}
      </Section>
      <Section count={answered.length} led={ledIn(answered)} name="calls:answered" title="Answered">
        {answered.length === 0 ? (
          <Row title="No calls yet" tone="mute" />
        ) : (
          <List inset={true}>
            {answered.map((call) => (
              <CallRow
                actions={actionOf(call, session)}
                call={call}
                key={call.call}
                session={session}
              />
            ))}
          </List>
        )}
      </Section>
      {made.elsewhere === 0 ? null : (
        <Aside>
          <Elsewhere
            count={made.elsewhere}
            session={session}
            what={things(made.elsewhere, 'call')}
          />
        </Aside>
      )}
    </PlacePanel>
  );
}
