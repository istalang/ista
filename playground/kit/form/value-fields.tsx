/**
 * The fields of a value being typed in (docs/work/playground/design.md §4.1): one form for every
 * type a program's interface describes, drawn from its schema, over a draft its owner keeps
 * (draft.ts).
 *
 * - **Hand-written over the toolchain's own schema dialect,** which is closed (`shapeOf`, the package's).
 *   A general JSON Schema form library was weighed and left: `@rjsf/core` and `@jsonforms/react`
 *   both keep an integer as a JavaScript number, so a whole number past 2^53 would need a field
 *   of our own for every integer; both bring a validator (ajv) for a check the session already
 *   makes; and every widget and template would be replaced to draw the canvas's form.
 * - **Each field says its name and its type,** and its problem beside it once the form was sent.
 * - A part that repeats (an array's items, a map's entries) is added and removed one by one.
 */

import { encodeJson } from '@istalang/ista/json';
import {
  type FieldShape,
  type Shape,
  shapeOf,
  type Typed,
  within,
} from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Button } from '../blocks/button.tsx';
import { Labelled, TextInput } from '../blocks/field.tsx';
import { Segmented } from '../blocks/segmented.tsx';
import { typeWords } from '../schema/type-words.ts';
import { chosenVariant, type Draft, emptyDraft, type Problems, under } from './draft.ts';

interface FieldProps {
  /** What it is called: a parameter's or a field's name. */
  readonly label: string;
  /** Where it is in the whole draft, which its problem is said by. */
  readonly path: string;
  readonly typed: Typed;
  readonly draft: Draft;
  readonly onChange: (draft: Draft) => void;
  readonly problems: Problems;
}

const JSON_LINES = 3;

function TextValue({ label, path, typed, draft, onChange, problems }: FieldProps): ReactNode {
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
function Chosen({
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
function Nested({ children }: { readonly children: ReactNode }): ReactNode {
  return <div className="flex flex-col gap-3 border-line2 border-l-2 pl-3">{children}</div>;
}

function FieldsOf({
  fields,
  drafts,
  onChange,
  path,
  typed,
  problems,
}: Pick<FieldProps, 'path' | 'typed' | 'problems'> & {
  readonly fields: readonly FieldShape[];
  readonly drafts: Readonly<Record<string, Draft>>;
  readonly onChange: (drafts: Readonly<Record<string, Draft>>) => void;
}): ReactNode {
  return fields.map(({ name, schema, required }) => {
    const field = {
      label: name,
      onChange: (next: Draft) => onChange({ ...drafts, [name]: next }),
      path: under(path, name),
      problems,
      typed: within(typed, schema),
    };
    const held = drafts[name];
    return required ? (
      <ValueFields {...field} draft={held ?? emptyDraft(field.typed)} key={name} />
    ) : (
      <Settable
        {...field}
        draft={held ?? { kind: 'defaulted', of: undefined }}
        key={name}
        kind="defaulted"
        of={field.typed}
        unset={DEFAULT}
      />
    );
  });
}

const NONE = 'none';
const DEFAULT = 'its default';
const SET = 'a value';
const REMOVE = 'Remove';

/**
 * A value that is either left unset, in the word `unset`, or typed in as a value of `of`: an
 * optional's none, and the default of a field that has one.
 */
function Settable(
  props: FieldProps & {
    readonly kind: 'optional' | 'defaulted';
    readonly of: Typed;
    readonly unset: string;
  },
): ReactNode {
  const { label, draft, onChange, kind, of, unset } = props;
  const inner = draft.kind === kind ? draft.of : undefined;
  return (
    <Chosen
      {...props}
      choices={[unset, SET]}
      chosen={inner === undefined ? unset : SET}
      onChoose={(choice) => onChange({ kind, of: choice === unset ? undefined : emptyDraft(of) })}
    >
      {inner === undefined ? null : (
        <Nested>
          <ValueFields
            {...props}
            draft={inner}
            label={label}
            onChange={(next) => onChange({ kind, of: next })}
            typed={of}
          />
        </Nested>
      )}
    </Chosen>
  );
}

function Items(
  props: FieldProps & { readonly shape: Shape & { kind: 'array' | 'tuple' } },
): ReactNode {
  const { label, path, typed, draft, onChange, problems, shape } = props;
  const items = draft.kind === 'items' ? draft.items : [];
  const fixed = shape.kind === 'tuple';
  const schemaAt = (at: number) => (shape.kind === 'tuple' ? (shape.items[at] ?? {}) : shape.items);
  const changed = (next: readonly Draft[]) => onChange({ kind: 'items', items: next });
  return (
    <Labelled hint={typeWords(typed)} label={label} problem={problems.get(path)}>
      <Nested>
        {items.map((item, at) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: an item being typed has no identity but its place.
          <div className="flex items-end gap-2" key={at}>
            <div className="min-w-0 flex-1">
              <ValueFields
                draft={item}
                label={`${label} ${at + 1}`}
                onChange={(next) => changed(items.with(at, next))}
                path={under(path, at)}
                problems={problems}
                typed={within(typed, schemaAt(at))}
              />
            </div>
            {fixed ? null : (
              <Button
                label={`${REMOVE} ${label} ${at + 1}`}
                onPress={() => changed(items.toSpliced(at, 1))}
                tone="ghost"
              >
                {REMOVE}
              </Button>
            )}
          </div>
        ))}
        {fixed ? null : (
          <div>
            <Button
              onPress={() => changed([...items, emptyDraft(within(typed, schemaAt(items.length)))])}
            >
              {`Add to ${label}`}
            </Button>
          </div>
        )}
      </Nested>
    </Labelled>
  );
}

function Entries(props: FieldProps & { readonly shape: Shape & { kind: 'map' } }): ReactNode {
  const { label, path, typed, draft, onChange, problems, shape } = props;
  const entries = draft.kind === 'entries' ? draft.entries : [];
  const values = within(typed, shape.values);
  const changed = (next: typeof entries) => onChange({ kind: 'entries', entries: next });
  return (
    <Labelled hint={typeWords(typed)} label={label} problem={problems.get(path)}>
      <Nested>
        {entries.map((entry, at) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: an entry being typed has no identity but its place, its key changing as it is typed.
          <div className="flex flex-col gap-2" key={at}>
            <TextInput
              label={`${label} key ${at + 1}`}
              onChange={(key) => changed(entries.with(at, { ...entry, key }))}
              value={entry.key}
            />
            <ValueFields
              draft={entry.value}
              label={`${label} value ${at + 1}`}
              onChange={(value) => changed(entries.with(at, { ...entry, value }))}
              path={under(path, at)}
              problems={problems}
              typed={values}
            />
            <div>
              <Button
                label={`${REMOVE} ${label} ${at + 1}`}
                onPress={() => changed(entries.toSpliced(at, 1))}
                tone="ghost"
              >
                {REMOVE}
              </Button>
            </div>
          </div>
        ))}
        <div>
          <Button
            onPress={() => changed([...entries, { key: '', value: emptyDraft(values) }])}
          >{`Add to ${label}`}</Button>
        </div>
      </Nested>
    </Labelled>
  );
}

function Variants(props: FieldProps & { readonly shape: Shape & { kind: 'enum' } }): ReactNode {
  const { path, typed, draft, onChange, problems, shape } = props;
  const chosen = draft.kind === 'variant' ? draft.chosen : undefined;
  const fields = shape.variants.find(({ name }) => name === chosen)?.fields ?? [];
  return (
    <Chosen
      {...props}
      choices={shape.variants.map(({ name }) => name)}
      chosen={chosen}
      onChoose={(name) => onChange(chosenVariant(typed, name))}
    >
      {draft.kind !== 'variant' || fields.length === 0 ? null : (
        <Nested>
          <FieldsOf
            drafts={draft.fields}
            fields={fields}
            onChange={(next) => onChange({ ...draft, fields: next })}
            path={path}
            problems={problems}
            typed={typed}
          />
        </Nested>
      )}
    </Chosen>
  );
}

/** The fields of the value `draft` holds, of the type `typed`. */
export function ValueFields(props: FieldProps): ReactNode {
  const { label, path, typed, draft, onChange, problems } = props;
  const shape = shapeOf(typed);
  switch (shape.kind) {
    case 'bool':
      return (
        <Chosen
          {...props}
          choices={['true', 'false']}
          chosen={
            draft.kind === 'bool' && draft.value !== undefined ? String(draft.value) : undefined
          }
          onChoose={(choice) => onChange({ kind: 'bool', value: choice === 'true' })}
        />
      );
    case 'literals':
      return (
        <Chosen
          {...props}
          choices={shape.values.map(encodeJson)}
          chosen={draft.kind === 'text' && draft.text !== '' ? draft.text : undefined}
          onChoose={(text) => onChange({ kind: 'text', text })}
        />
      );
    case 'none':
      return (
        <Labelled hint={typeWords(typed)} label={label}>
          <div className="text-mute">{NONE}</div>
        </Labelled>
      );
    case 'optional':
      return <Settable {...props} kind="optional" of={within(typed, shape.of)} unset={NONE} />;
    case 'array':
    case 'tuple':
      return <Items {...props} shape={shape} />;
    case 'map':
      return <Entries {...props} shape={shape} />;
    case 'struct':
      return (
        <Labelled hint={typeWords(typed)} label={label} problem={problems.get(path)}>
          <Nested>
            <FieldsOf
              drafts={draft.kind === 'fields' ? draft.fields : {}}
              fields={shape.fields}
              onChange={(fields) => onChange({ kind: 'fields', fields })}
              path={path}
              problems={problems}
              typed={typed}
            />
          </Nested>
        </Labelled>
      );
    case 'enum':
      return <Variants {...props} shape={shape} />;
    default:
      return <TextValue {...props} />;
  }
}
