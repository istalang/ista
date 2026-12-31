/**
 * The parts every field of a value is drawn from (value-fields.tsx): what a field is given, a
 * line of text, a choice among a few, and the indent of the fields under a name.
 */

import { shapeOf, type Typed } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Labelled, TextInput } from '../blocks/fields/field.tsx';
import { Segmented } from '../blocks/segmented.tsx';
import { typeWords } from '../schema/type-words.ts';
import type { Draft, Problems } from './draft.ts';

export interface FieldProps {
  /** What it is called: a parameter's or a field's name. */
  readonly label: string;
  /** Where it is in the whole draft, which its problem is said by. */
  readonly path: string;
  readonly typed: Typed;
  readonly draft: Draft;
  readonly onChange: (draft: Draft) => void;
  readonly problems: Problems;
  /** The value is all its form asks for: a struct's fields stand as the form's own. */
  readonly isWhole?: boolean;
}

const JSON_LINES = 3;

export function TextValue({
  label,
  path,
  typed,
  draft,
  onChange,
  problems,
}: FieldProps): ReactNode {
  return (
    <TextInput
      hint={typeWords(typed)}
      label={label}
      // A type the dialect has no spelling for is typed in as JSON, which takes room.
      lines={shapeOf(typed).kind === 'any' ? JSON_LINES : 1}
      onChange={(text) => onChange({ kind: 'text', text })}
      problem={problems.get(path)}
      value={draft.kind === 'text' ? draft.text : ''}
    />
  );
}

/** One of a few, all in sight: a bool's two, an enum's variants, a literal's values. */
export function Chosen({
  label,
  path,
  typed,
  problems,
  choices,
  chosen,
  onChoose,
  children,
}: Pick<FieldProps, 'label' | 'path' | 'typed' | 'problems'> & {
  readonly choices: readonly string[];
  readonly chosen: string | undefined;
  readonly onChoose: (choice: string) => void;
  readonly children?: ReactNode;
}): ReactNode {
  return (
    <Labelled hint={typeWords(typed)} label={label} problem={problems.get(path)}>
      <div>
        <Segmented
          choices={choices.map((id) => ({ id, title: id }))}
          chosen={chosen}
          label={label}
          onChoose={onChoose}
        />
      </div>
      {children}
    </Labelled>
  );
}

/** The fields under a name: a struct's, a variant's, an item's. */
export function Nested({ children }: { readonly children: ReactNode }): ReactNode {
  return <div className="flex flex-col gap-3 border-line2 border-l-2 pl-3">{children}</div>;
}
