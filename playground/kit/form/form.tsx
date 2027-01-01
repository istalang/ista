/**
 * The kit's form (docs/arch/playground-plugins.md): the fields of one value or of several,
 * each of a type of the interface, and one button handing over the values they make. The one
 * form of the page: an answer to a held call, a start's inputs and a plug-in's are all this.
 *
 * - **What is typed is the page's own, by `name`:** a panel is unmounted whenever another takes
 *   its place, and a half typed value must still be there after a look at the logs.
 * - **Enter in a field sends it as its button does:** a form of the browser's, its button the one
 *   that submits, so the keyboard's way and the press are one path. Disabled, neither sends.
 * - **Nothing is handed over while a field lacks something:** the first press says what, each
 *   beside its field, and nothing more until it is typed.
 * - **Whoever takes the values may refuse them,** now or once a session answered: its words are
 *   said in the form, with what was typed kept. What was typed while it was awaited is kept too:
 *   the answer changes the form's state as it then stands, never as it stood when sent.
 */

import type { JsonValue } from '@istalang/ista/interface';
import type { Typed } from '@istalang/ista/playground';
import { thrownMessage } from '@istalang/ista/playground';
import type { ReactNode, SyntheticEvent } from 'react';
import { Button, type ButtonTone } from '../blocks/buttons/button.tsx';
import { Actions, Text } from '../blocks/layout.tsx';
import { usePageState } from '../page-state.ts';
import { type Draft, emptyDraft, filled, type Problems } from './draft.ts';
import { ValueFields } from './value-fields.tsx';

/** One value a form asks for: what it is called, and its type. */
export interface FormField {
  readonly name: string;
  /** The type's schema, with the named types its references lead to: one direction of an interface's. */
  readonly typed: Typed;
}

interface Typing {
  readonly drafts: Readonly<Record<string, Draft>>;
  /** Whether it was sent with something lacking: problems are said from then on. */
  readonly tried: boolean;
  readonly refused: string | undefined;
}

const noProblems: Problems = new Map();

export function Form({
  name,
  fields,
  first,
  submit,
  tone = 'primary',
  isDisabled = false,
  empty,
  actions = 'start',
  onSubmit,
  children,
}: {
  /** The page's key of what is typed in it. */
  readonly name: string;
  readonly fields: readonly FormField[];
  /** What the fields hold at first, by their names; nothing typed, without one. */
  readonly first?: Readonly<Record<string, Draft>>;
  /** What the button says. */
  readonly submit: string;
  readonly tone?: ButtonTone;
  readonly isDisabled?: boolean;
  /** What is said where there is no field to fill in. */
  readonly empty?: string;
  /** Where its buttons stand: at the `end` in a dialog, which they close, its own button last. */
  readonly actions?: 'start' | 'end';
  /**
   * Takes the values, in the fields' order, each as the JSON its type reads, whole numbers
   * exact. What it gives back refuses them, in words.
   */
  readonly onSubmit: (
    values: readonly JsonValue[],
  ) => string | undefined | Promise<string | undefined>;
  /** More to press beside the button. */
  readonly children?: ReactNode;
}): ReactNode {
  const [typing, setTyping] = usePageState<Typing>(name, {
    drafts: first ?? {},
    tried: false,
    refused: undefined,
  });
  const read = fields.map((field) => {
    const draft = typing.drafts[field.name] ?? emptyDraft(field.typed);
    return { ...field, draft, ...filled(draft, field.typed) };
  });
  const send = () => {
    if (read.some(({ problems }) => problems.size > 0)) {
      setTyping((held) => ({ ...held, tried: true }));
      return;
    }
    Promise.resolve(onSubmit(read.map(({ value }) => value as JsonValue)))
      .then((refused) => setTyping((held) => ({ ...held, tried: false, refused })))
      .catch((error: unknown) => setTyping((held) => ({ ...held, refused: thrownMessage(error) })));
  };
  const sent = (event: SyntheticEvent) => {
    event.preventDefault();
    // A dialog's form is drawn elsewhere on the page: it is no part of a form around its control.
    event.stopPropagation();
    if (!isDisabled) {
      send();
    }
  };
  const own = (
    <Button isDisabled={isDisabled} isSubmit={true} tone={tone}>
      {submit}
    </Button>
  );
  return (
    <form className="flex flex-col gap-3" noValidate={true} onSubmit={sent}>
      {fields.length === 0 && empty !== undefined ? <Text muted={true}>{empty}</Text> : null}
      {read.map(({ name: field, typed, draft, problems }) => (
        <ValueFields
          draft={draft}
          isWhole={fields.length === 1}
          key={field}
          label={field}
          onChange={(next) =>
            setTyping((held) => ({
              ...held,
              drafts: { ...held.drafts, [field]: next },
              refused: undefined,
            }))
          }
          path=""
          problems={typing.tried ? problems : noProblems}
          typed={typed}
        />
      ))}
      {typing.refused === undefined ? null : (
        <div className="text-[13px] text-err" role="alert">
          {typing.refused}
        </div>
      )}
      <Actions at={actions}>
        {actions === 'end' ? (
          <>
            {children}
            {own}
          </>
        ) : (
          <>
            {own}
            {children}
          </>
        )}
      </Actions>
    </form>
  );
}
