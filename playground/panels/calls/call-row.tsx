/**
 * A call as a row (the canvas, PanelCalls): what was asked, what came back, when, and who
 * answered or how it stands while nobody has: the one row of Calls, under To answer and under
 * Answered, so a call reads the same in both.
 *
 * Who answered is a badge whose shape says it before its colour: the person filled, a stand-in
 * dashed, a real service outlined. One its stand-in says failed (`CallWords.failed`: a database's
 * refusal, which the program was given as a value) says so after who answered, as a failure.
 */

import type { EventOf } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Badge, type BadgeTone } from '../../kit/blocks/badge.tsx';
import { CallItem } from '../../kit/blocks/lists/call-item.tsx';
import { dayAndTime, durations, span, yearOf } from '../../kit/words/times.ts';
import { type BaseSession, isOverThere } from '../../view/base-session.ts';
import { isLeftOpen } from '../../view/calls.ts';
import { callWords } from '../../view/run.ts';
import { type CallStanding, callStanding, type Unanswered } from '../shared/standing-words.ts';
import { askedWords } from './call-values.ts';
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

/** Who answered `call`. */
function answererOf(call: Call, by: NonNullable<Call['answerer']>): Who {
  if (by.kind === 'person') {
    return { words: 'You', tone: 'you' };
  }
  return by.kind === 'standIn'
    ? { words: call.words?.answeredBy ?? `Stand-in: ${by.standIn}`, tone: 'standIn' }
    : { words: 'Real service', tone: 'real' };
}

/** Who answered `call`, and that it failed where it did, or how it stands while nobody has. */
function whoOf(call: Call, standing: CallStanding): Who {
  if (standing.how !== 'answered') {
    return { words: standing.words, tone: unansweredTones[standing.how] };
  }
  const who = answererOf(call, standing.by);
  return standing.failed ? { words: `${who.words}, failed`, tone: 'fail' } : who;
}

/** When it was asked and answered; of one nobody answered, since when, by the clock `now`. */
function whenWords(call: Call, standing: CallStanding, now: number): string {
  const asked = dayAndTime(call.asked, yearOf(now));
  if (standing.how === 'open' || standing.how === 'never') {
    const waited = now - call.asked;
    return `Since ${asked}${waited >= durations.minutes ? `, ${span(waited)} ago` : ''}`;
  }
  if (!call.waits) {
    return `${asked}, answered on the spot`;
  }
  return call.answered !== undefined && call.answered > call.asked
    ? `${asked}, answered ${dayAndTime(call.answered, yearOf(now))}`
    : asked;
}

/**
 * What was passed and what came back; of a call its stand-in titled, what came back alone: the
 * title says what was asked, in its own words. One left for the person always says what was
 * passed, as written: it is what they answer.
 */
function codeOf(call: Call, session: BaseSession): string | undefined {
  const result = outcomeWords(call, session.manifest);
  if (call.words?.title !== undefined && !isLeftOpen(call)) {
    return result;
  }
  return `${askedWords(call, session.manifest)}${result === undefined ? '' : `  →  ${result}`}`;
}

/** `call` as it stood at the place looked at, with what its panel offers of it. */
export function CallRow({
  session,
  call,
  actions,
  children,
}: {
  readonly session: BaseSession;
  readonly call: Call;
  readonly actions?: ReactNode;
  /** What is filled in of it, under the row: the form that answers it. */
  readonly children?: ReactNode;
}): ReactNode {
  const standing = callStanding(call, isOverThere(session));
  const who = whoOf(call, standing);
  return (
    <CallItem
      actions={actions}
      badge={<Badge tone={who.tone}>{who.words}</Badge>}
      call={call}
      code={codeOf(call, session)}
      session={session}
      sub={whenWords(call, standing, session.there.clock ?? call.asked)}
      title={callWords(call)}
    >
      {children}
    </CallItem>
  );
}
