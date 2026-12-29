/**
 * The kit's form for one value of a type (docs/work/playground/design.md §4.2): the fields the
 * type's schema describes, and one button handing over the value they make.
 *
 * - **Nothing is handed over while a field lacks something:** the first press says what, each
 *   beside its field, and nothing more until it is typed.
 * - What is typed is the form's own while it is mounted. A panel that must keep it longer holds
 *   the draft itself and draws `ValueFields`.
 */

import type { JsonValue } from '@istalang/ista/interface';
import type { Typed } from '@istalang/ista/playground';
import { type ReactNode, useState } from 'react';
import { Button } from '../blocks/button.tsx';
import { Actions } from '../blocks/layout.tsx';
import { type Draft, emptyDraft, filled, type Problems } from './draft.ts';
import { ValueFields } from './value-fields.tsx';

const noProblems: Problems = new Map();

export function Form({
  typed,
  label,
  first,
  submit,
  onSubmit,
}: {
  /** The type's schema, with the named types its references lead to: one direction of an interface's. */
  readonly typed: Typed;
  /** What the value is, in a word: its field's name. */
  readonly label: string;
  /** What the fields hold at first; nothing typed, without one. */
  readonly first?: Draft;
  /** What the button says. */
  readonly submit: string;
  /** Takes the value as the JSON its type reads, whole numbers exact. */
  readonly onSubmit: (value: JsonValue) => void;
}): ReactNode {
  const [draft, setDraft] = useState(() => first ?? emptyDraft(typed));
  const [hasTried, setTried] = useState(false);
  const { value, problems } = filled(draft, typed);
  return (
    <div className="flex flex-col gap-3">
      <ValueFields
        draft={draft}
        label={label}
        onChange={setDraft}
        path=""
        problems={hasTried ? problems : noProblems}
        typed={typed}
      />
      <Actions>
        <Button
          onPress={() => {
            setTried(problems.size > 0);
            if (problems.size === 0) {
              onSubmit(value as JsonValue);
            }
          }}
          tone="primary"
        >
          {submit}
        </Button>
      </Actions>
    </div>
  );
}
