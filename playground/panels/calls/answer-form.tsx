/**
 * The form answering one held call (docs/arch/playground-plugins.md), under the call's own lines
 * in To answer, in the three ways there
 * are: with a value of the type it returns, with the failure that type expects (a `Result`'s
 * `Err`, which the program can handle), or with a crash, as if the service broke.
 *
 * - **The session judges the answer:** what the form sends is checked against the call's schema
 *   there, and a refusal is said in the form, with what was typed kept.
 * - **What is typed is the page's:** each way is a form of its own, by the call, so switching the
 *   way or the panel loses nothing.
 */

import type { InterfaceExtern, JsonValue, ProgramInterface } from '@istalang/ista/interface';
import { encodeJson } from '@istalang/ista/json';
import type { Typed } from '@istalang/ista/playground';
import {
  type Commands,
  type EventOf,
  failureOf,
  refusalOf,
  resultSidesOf,
  successOf,
} from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import type { ButtonTone } from '../../kit/blocks/buttons/button.tsx';
import { Text } from '../../kit/blocks/layout.tsx';
import { Segmented } from '../../kit/blocks/segmented.tsx';
import { Form } from '../../kit/form/form.tsx';
import { usePageState } from '../../kit/page-state.ts';
import type { BaseSession } from '../../view/base-session.ts';

type Way = 'answer' | 'fail' | 'crash';

interface WayShown {
  readonly title: string;
  /** What the way does to the program, where its name and its field do not say. */
  readonly about?: string;
  /** The name of what is typed in. */
  readonly label: string;
  readonly send: string;
  readonly tone: ButtonTone;
}

const ways: Readonly<Record<Way, WayShown>> = {
  answer: {
    title: 'Answer',
    label: 'value',
    send: 'Send answer',
    tone: 'you',
  },
  fail: {
    title: 'Fail as expected',
    about: 'The program receives an Err it can handle.',
    label: 'error',
    send: 'Send the failure',
    tone: 'you',
  },
  crash: {
    title: 'Crash',
    about: 'As if the service broke. The run ends. Contexts keep their last save.',
    label: 'message',
    send: 'Crash the call',
    tone: 'fail',
  },
};

const NO_MESSAGE = 'no message';

const text: Typed = { schema: { type: 'string' }, types: {} };

/** What each way types in, for a call of `extern`: no `fail` where it returns no `Result`. */
function typedWays(
  extern: InterfaceExtern | undefined,
  described: ProgramInterface | undefined,
): Partial<Readonly<Record<Way, Typed>>> {
  // The program reads the answer: its types as read.
  const types = described?.types.read ?? {};
  const sides = extern && resultSidesOf(extern.result.type, types);
  return {
    answer: { schema: sides?.value ?? extern?.result.schema ?? {}, types },
    ...(sides ? { fail: { schema: sides.error, types } } : {}),
    crash: text,
  };
}

/** What answers the call: a crash, or the value typed in, as the side of a `Result` it is. */
function outcomeOf(
  way: Way,
  isResult: boolean,
  value: unknown,
): Commands['answer']['command']['outcome'] {
  if (way === 'crash') {
    return { kind: 'crash', message: value === '' ? NO_MESSAGE : String(value) };
  }
  // A `Result`'s answer is one of its two sides; any other type's is the value itself.
  const answered = way === 'fail' ? failureOf(value as JsonValue) : value;
  const whole = way === 'answer' && isResult ? successOf(value as JsonValue) : answered;
  return { kind: 'value', json: encodeJson(whole) };
}

export function AnswerForm({
  session,
  call,
  extern,
}: {
  readonly session: BaseSession;
  readonly call: EventOf<'call'>;
  readonly extern: InterfaceExtern | undefined;
}): ReactNode {
  const described = session.manifest;
  const [way, setWay] = usePageState<Way>(`answer:${call.call}`, 'answer');
  const typedBy = typedWays(extern, described);
  const isResult = typedBy.fail !== undefined;
  const shown = ways[way];

  const send = async ([value]: readonly JsonValue[]) => {
    const outcome = outcomeOf(way, isResult, value);
    return refusalOf(await session.command({ kind: 'answer', call: call.call, outcome }));
  };

  return (
    <div className="flex flex-col gap-2 pt-1">
      <Segmented
        choices={(Object.keys(typedBy) as Way[]).map((id) => ({ id, title: ways[id].title }))}
        chosen={way}
        label="How to answer"
        onChoose={setWay}
      />
      {shown.about === undefined ? null : <Text muted={true}>{shown.about}</Text>}
      <Form
        fields={[{ name: shown.label, typed: typedBy[way] ?? text }]}
        key={way}
        name={`answer:${call.call}:${way}`}
        onSubmit={send}
        submit={shown.send}
        tone={shown.tone}
      />
    </div>
  );
}
