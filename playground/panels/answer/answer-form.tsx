/**
 * The form answering one held call (docs/arch/playground-plugins.md), in the three ways there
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
  resultSidesOf,
  successOf,
} from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Button, type ButtonTone } from '../../kit/blocks/button.tsx';
import { Card, Text } from '../../kit/blocks/layout.tsx';
import { Segmented } from '../../kit/blocks/segmented.tsx';
import { Form } from '../../kit/form/form.tsx';
import { usePageState } from '../../kit/page-state.ts';
import { typeWords } from '../../kit/schema/type-words.ts';
import type { BaseSession } from '../../view/base-session.ts';
import { callWords } from '../../view/run.ts';

type Way = 'answer' | 'fail' | 'crash';

interface WayShown {
  readonly title: string;
  readonly about: (returns: string) => string;
  /** The name of what is typed in. */
  readonly label: string;
  readonly send: string;
  readonly tone: ButtonTone;
}

const ways: Readonly<Record<Way, WayShown>> = {
  answer: {
    title: 'Answer',
    about: (returns) => `Returns ${returns}`,
    label: 'value',
    send: 'Send answer',
    tone: 'you',
  },
  fail: {
    title: 'Fail as expected',
    about: () => 'The program receives an Err it can handle.',
    label: 'error',
    send: 'Send the failure',
    tone: 'you',
  },
  crash: {
    title: 'Crash',
    about: () => 'As if the service broke. The run ends. Contexts keep their last save.',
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

/**
 * What a call of `extern` returns, as Ista writes it: a `Result` with both its sides, which its
 * schema's name alone leaves out (`Result<String, String>`).
 */
function returnWords(
  extern: InterfaceExtern,
  { answer, fail }: Partial<Readonly<Record<Way, Typed>>>,
): string {
  const whole = typeWords({ schema: extern.result.schema, types: answer?.types ?? {} });
  return answer === undefined || fail === undefined
    ? whole
    : `${whole}<${typeWords(answer)}, ${typeWords(fail)}>`;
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

const LEAVE = 'Leave it waiting';

export function AnswerForm({
  session,
  call,
  extern,
  onClose,
}: {
  readonly session: BaseSession;
  readonly call: EventOf<'call'>;
  readonly extern: InterfaceExtern | undefined;
  readonly onClose: () => void;
}): ReactNode {
  const described = session.manifest;
  const [way, setWay] = usePageState<Way>(`answer:${call.call}`, 'answer');
  const typedBy = typedWays(extern, described);
  const isResult = typedBy.fail !== undefined;
  const shown = ways[way];
  const returns = extern === undefined ? 'a value' : returnWords(extern, typedBy);

  const send = async ([value]: readonly JsonValue[]) => {
    const outcome = outcomeOf(way, isResult, value);
    const answer = await session.command({ kind: 'answer', call: call.call, outcome });
    if (answer.kind !== 'refused') {
      onClose();
    }
    return answer.kind === 'refused' ? answer.why : undefined;
  };

  return (
    <Card you={true}>
      <div className="flex flex-col gap-3 p-[13px]">
        <div>
          <h4 className="m-0 font-semibold text-[13.5px] text-ink">{`Answer ${callWords(call)}`}</h4>
          <Text muted={true}>{shown.about(returns)}</Text>
        </div>
        <div>
          <Segmented
            choices={(Object.keys(typedBy) as Way[]).map((id) => ({ id, title: ways[id].title }))}
            chosen={way}
            label="How to answer"
            onChoose={setWay}
          />
        </div>
        <Form
          fields={[{ name: shown.label, typed: typedBy[way] ?? text }]}
          key={way}
          name={`answer:${call.call}:${way}`}
          onSubmit={send}
          submit={shown.send}
          tone={shown.tone}
        >
          <Button onPress={onClose} tone="ghost">
            {LEAVE}
          </Button>
        </Form>
      </div>
    </Card>
  );
}
