/**
 * A call as a row (the canvas, PanelCalls): what was asked, what came back, when, and who
 * answered. The one row for Calls and for what To answer keeps of the calls the person answered,
 * so a call reads the same wherever it is listed.
 *
 * Who answered is a badge whose shape says it before its colour: the person filled, a stand-in
 * dashed, a real service outlined.
 */

import type { EventOf } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Badge, type BadgeTone } from '../../kit/blocks/badge.tsx';
import { CallLink, RanLink } from '../../kit/blocks/links.tsx';
import { Item } from '../../kit/blocks/list.tsx';
import { dayAndTime, yearOf } from '../../kit/words/times.ts';
import type { BaseSession } from '../../view/base-session.ts';
import { callWords } from '../../view/run.ts';
import { askedWords } from './call-values.ts';
import { outcomeWords } from './outcome-words.ts';
import { callStanding, isOverThere, type Unanswered } from './standing-words.ts';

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
function whoOf(call: Call, isOver: boolean): Who {
  const standing = callStanding(call, isOver);
  if (standing.how !== 'answered') {
    return { words: standing.words, tone: unansweredTones[standing.how] };
  }
  const { by } = standing;
  if (by.kind === 'person') {
    return { words: 'You', tone: 'you' };
  }
  return by.kind === 'standIn'
    ? { words: call.words?.answeredBy ?? `Stand-in: ${by.standIn}`, tone: 'standIn' }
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

/**
 * What was passed and what came back; of a call its stand-in titled, what came back alone: the
 * title says what was asked, in its own words.
 */
function codeOf(call: Call, session: BaseSession): string | undefined {
  const result = outcomeWords(call, session.manifest);
  if (call.words?.title !== undefined) {
    return result;
  }
  return `${askedWords(call, session.manifest)}${result === undefined ? '' : `  →  ${result}`}`;
}

/** `call` as it stood at the place looked at, with what its panel offers of it. */
export function CallRow({
  session,
  call,
  actions,
}: {
  readonly session: BaseSession;
  readonly call: Call;
  readonly actions?: ReactNode;
}): ReactNode {
  const { viewed, there } = session;
  const who = whoOf(call, isOverThere(viewed));
  return (
    <Item
      actions={actions}
      badge={<Badge tone={who.tone}>{who.words}</Badge>}
      code={codeOf(call, session)}
      links={
        <>
          <CallLink call={call} session={session} />
          <RanLink ran={call.by} session={session} />
        </>
      }
      mono={true}
      number={String(call.call)}
      on={session.item === call.call}
      sub={whenWords(call, yearOf(there.clock ?? call.asked))}
      title={callWords(call)}
    />
  );
}
