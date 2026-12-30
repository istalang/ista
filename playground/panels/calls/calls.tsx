/**
 * Calls (docs/arch/playground-plugins.md): every call to the outside, newest first, under the
 * module that answers it, each with what was asked, what came back and who answered.
 *
 * Who answered is a badge whose shape says it before its colour: the person filled, a stand-in
 * dashed, a real service outlined.
 */

import type { EventOf } from '@istalang/ista/playground';
import { counted, things } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Badge, type BadgeTone } from '../../kit/blocks/badge.tsx';
import { Button } from '../../kit/blocks/button.tsx';
import { Card, Empty, Heading, Panel } from '../../kit/blocks/layout.tsx';
import { Elsewhere, RanLink, SiteLink } from '../../kit/blocks/links.tsx';
import { Item, List } from '../../kit/blocks/list.tsx';
import { mayHaveMoved } from '../../kit/words/sites.ts';
import { dayAndTime, yearOf } from '../../kit/words/times.ts';
import type { BaseSession } from '../../view/base-session.ts';
import { hasRan } from '../../view/ran.ts';
import { callWords, endedWords, isEnded } from '../../view/run.ts';
import { builtInIds } from '../built-in-ids.ts';
import { askedWords } from '../shared/call-values.ts';
import { callStanding, type Unanswered } from '../shared/standing-words.ts';
import { callsMade, grouped } from './calls-made.ts';
import { outcomeWords } from './outcome-words.ts';

type Call = EventOf<'call'>;

interface Who {
  readonly words: string;
  readonly tone: BadgeTone;
}

const unansweredTones: Readonly<Record<Unanswered, BadgeTone>> = {
  crashed: 'fail',
  withdrawn: 'off',
  held: 'held',
  never: 'off',
  open: 'held',
};

/** Who answered `call`, or how it stands while nobody has. */
function whoOf(call: Call, ended: boolean): Who {
  const standing = callStanding(call, ended);
  if (standing.how !== 'answered') {
    return { words: standing.words, tone: unansweredTones[standing.how] };
  }
  const { by } = standing;
  if (by.kind === 'person') {
    return { words: 'You', tone: 'you' };
  }
  return by.kind === 'standIn'
    ? { words: call.words?.answeredBy ?? `Stand-in ${by.standIn}`, tone: 'standIn' }
    : { words: 'Real service', tone: 'real' };
}

function whenWords(call: Call, year: number): string {
  const asked = dayAndTime(call.asked, year);
  if (!call.waits) {
    return `${asked}, answered on the spot`;
  }
  return call.answered !== undefined && call.answered > call.asked
    ? `${asked}, answered ${dayAndTime(call.answered, year)}`
    : asked;
}

const OPEN_IN = 'Open in To answer';

function CallRow({
  session,
  call,
}: {
  readonly session: BaseSession;
  readonly call: Call;
}): ReactNode {
  const { viewed } = session;
  const ended = isEnded(viewed);
  const who = whoOf(call, ended);
  const result = outcomeWords(call, session.manifest);
  const waitsForPerson = call.state === 'open' && call.toAnswer && !ended;
  return (
    <Item
      actions={
        waitsForPerson ? (
          <Button onPress={() => session.open(builtInIds.answer, call.call)}>{OPEN_IN}</Button>
        ) : undefined
      }
      badge={<Badge tone={who.tone}>{who.words}</Badge>}
      on={session.item === call.call}
      code={`${askedWords(call, session.manifest)}${result === undefined ? '' : `  →  ${result}`}`}
      links={
        <>
          <SiteLink session={session} site={call.site} />
          <RanLink ran={call.by} session={session} />
        </>
      }
      mono={true}
      number={String(call.call)}
      sub={whenWords(call, yearOf(viewed.clock ?? call.asked))}
      title={callWords(call)}
    />
  );
}

export function Calls({ session }: { readonly session: BaseSession }): ReactNode {
  const { viewed } = session;
  const { inside, elsewhere } = callsMade(viewed);
  const hasRun = hasRan(viewed);
  return (
    <Panel
      about="Every call to the outside, newest first, under the module that answers it."
      ended={endedWords(viewed)}
      moved={mayHaveMoved(viewed)}
      title="Calls"
    >
      {grouped(inside, viewed).map(({ host, title, calls }) => (
        <div className="flex flex-col gap-3.5" key={host ?? ''}>
          <Heading badge={<Badge tone="off">{counted(calls.length, 'call')}</Badge>}>
            {title}
          </Heading>
          <Card>
            <List>
              {calls.map((call) => (
                <CallRow call={call} key={call.call} session={session} />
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
