/**
 * The form answering one held call (docs/work/playground/design.md §4.1), in the three ways there
 * are: with a value of the type it returns, with the failure that type expects (a `Result`'s
 * `Err`, which the program can handle), or with a crash, as if the service broke.
 *
 * - **The session judges the answer:** what the form sends is checked against the call's schema
 *   there, and a refusal is said in the form, with what was typed kept.
 * - **What is typed is the page's:** each way keeps its own draft, by the call, so switching the
 *   way or the panel loses nothing.
 */

import type { InterfaceExtern, JsonValue, ProgramInterface } from '@istalang/ista/interface';
import { encodeJson } from '@istalang/ista/json';
import {
  type Commands,
  type EventOf,
  failureOf,
  resultSidesOf,
  successOf,
} from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Button, type ButtonTone } from '../../kit/blocks/button.tsx';
import { Actions, Card, Text } from '../../kit/blocks/layout.tsx';
import { Segmented } from '../../kit/blocks/segmented.tsx';
import { type Draft, emptyDraft, filled, type Problems } from '../../kit/form/draft.ts';
import { ValueFields } from '../../kit/form/value-fields.tsx';
import { usePageState } from '../../kit/page-state.ts';
import type { Typed } from '../../kit/schema/shape.ts';
import { typeWords } from '../../kit/schema/type-words.ts';
import type { BaseSession } from '../shared/base-session.ts';
import { callWords } from '../shared/run-words.ts';

type Way = 'answer' | 'fail' | 'crash';

interface Typing {
  readonly way: Way;
  readonly drafts: Partial<Readonly<Record<Way, Draft>>>;
  /** Whether it was sent once: problems are said from then on. */
  readonly tried: boolean;
  readonly refused: string | undefined;
}

const fresh: Typing = { way: 'answer', drafts: {}, tried: false, refused: undefined };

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
    tone: 'bad',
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
  const described = session.viewed.build?.taken?.interface;
  const [typing, setTyping] = usePageState<Typing>(`answer:${call.call}`, fresh);
  const typedBy = typedWays(extern, described);
  const isResult = typedBy.fail !== undefined;
  const typed = typedBy[typing.way] ?? text;
  const draft = typing.drafts[typing.way] ?? emptyDraft(typed);
  const read = filled(draft, typed);
  const shown = ways[typing.way];
  const problems: Problems = typing.tried ? read.problems : new Map();
  const returns =
    extern === undefined
      ? 'a value'
      : typeWords({ schema: extern.result.schema, types: described?.types.read ?? {} });

  const send = () => {
    if (read.problems.size > 0) {
      setTyping({ ...typing, tried: true });
      return;
    }
    const outcome = outcomeOf(typing.way, isResult, read.value);
    session
      .send({ kind: 'answer', call: call.call, outcome })
      .then((answer) => {
        if (answer.kind === 'refused') {
          setTyping({ ...typing, tried: true, refused: answer.why });
        } else {
          onClose();
        }
      })
      .catch((error: unknown) => setTyping({ ...typing, tried: true, refused: String(error) }));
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
            chosen={typing.way}
            label="How to answer"
            onChoose={(way) => setTyping({ ...typing, way, refused: undefined })}
          />
        </div>
        <ValueFields
          draft={draft}
          label={shown.label}
          onChange={(next) =>
            setTyping({
              ...typing,
              drafts: { ...typing.drafts, [typing.way]: next },
              refused: undefined,
            })
          }
          path=""
          problems={problems}
          typed={typed}
        />
        {typing.refused === undefined ? null : (
          <div className="text-[13px] text-err" role="alert">
            {typing.refused}
          </div>
        )}
        <Actions>
          <Button onPress={send} tone={shown.tone}>
            {shown.send}
          </Button>
          <Button onPress={onClose} tone="ghost">
            {LEAVE}
          </Button>
        </Actions>
      </div>
    </Card>
  );
}
