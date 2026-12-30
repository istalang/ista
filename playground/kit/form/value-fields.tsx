/**
 * The fields of a value being typed in (docs/arch/playground-plugins.md): one form for every
 * type a program's interface describes, drawn from its schema, over a draft its owner keeps
 * (draft.ts).
 *
 * - **Hand-written over the toolchain's own schema dialect,** which is closed (`shapeOf`, the package's).
 *   A general JSON Schema form library was weighed and left: `@rjsf/core` and `@jsonforms/react`
 *   both keep an integer as a JavaScript number, so a whole number past 2^53 would need a field
 *   of our own for every integer; both bring a validator (ajv) for a check the session already
 *   makes; and every widget and template would be replaced to draw the canvas's form.
 * - **Each field says its name and its type,** and its problem beside it once the form was sent.
 * - **An optional is one field where its value is typed as text** (the canvas, PanelAnswer:
 *   `note`, "String, optional"): left empty it is none. Any other optional is chosen, none or a
 *   value. A field the type lets be left out is asked once, never as "its default" and then as an
 *   optional: left out, an optional holds none unless its declaration says otherwise.
 * - **A value that is all its form asks for stands as the form's own fields** (`isWhole`): a
 *   struct's fields are not put under a name the person never wrote.
 * - A part that repeats (an array's items, a map's entries) is added and removed one by one.
 */

import { encodeJson } from '@istalang/ista/json';
import {
  type FieldShape,
  itemSchema,
  type Shape,
  shapeOf,
  type Typed,
  variantFields,
  within,
} from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Button } from '../blocks/button.tsx';
import { Labelled, TextInput } from '../blocks/field.tsx';
import { typeWords } from '../schema/type-words.ts';
import { chosenVariant, type Draft, emptyDraft, fieldDraft, under } from './draft.ts';
import { Chosen, type FieldProps, Nested, TextValue } from './field-parts.tsx';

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
  return fields.map((shape) => {
    const { name, schema, required } = shape;
    const field = {
      label: name,
      onChange: (next: Draft) => onChange({ ...drafts, [name]: next }),
      path: under(path, name),
      problems,
      typed: within(typed, schema),
    };
    const draft = drafts[name] ?? fieldDraft(shape, typed);
    if (required) {
      return <ValueFields {...field} draft={draft} key={name} />;
    }
    const of = shapeOf(field.typed);
    return of.kind === 'optional' ? (
      <LeftOutOptional {...field} draft={draft} key={name} of={within(typed, of.of)} />
    ) : (
      <Settable
        {...field}
        draft={draft}
        key={name}
        kind="defaulted"
        of={field.typed}
        unset={DEFAULT}
      />
    );
  });
}

/** Whether a value of `typed` is typed as one line of text. */
function isTyped(typed: Typed): boolean {
  const { kind } = shapeOf(typed);
  return kind === 'string' || kind === 'int' || kind === 'float';
}

const OPTIONAL = 'optional';

/**
 * An optional of the type `of`, given as `inner` or left empty: one line of text where its value
 * is typed as text, empty being none, else the choice of none or a value.
 */
function Optional(
  props: Omit<FieldProps, 'draft' | 'onChange'> & {
    readonly of: Typed;
    readonly inner: Draft | undefined;
    readonly onSet: (inner: Draft | undefined) => void;
  },
): ReactNode {
  const { label, path, problems, of, inner, onSet } = props;
  // An empty text that is held is no none: one field cannot say it, so it is drawn as a choice.
  const isEmptyText = inner?.kind === 'text' && inner.text === '';
  if (isTyped(of) && !isEmptyText) {
    return (
      <TextInput
        hint={`${typeWords(of)}, ${OPTIONAL}`}
        label={label}
        onChange={(text) => onSet(text === '' ? undefined : { kind: 'text', text })}
        problem={problems.get(path)}
        value={inner?.kind === 'text' ? inner.text : ''}
      />
    );
  }
  return (
    <Chosen
      {...props}
      choices={[NONE, SET]}
      chosen={inner === undefined ? NONE : SET}
      onChoose={(choice) => onSet(choice === NONE ? undefined : emptyDraft(of))}
    >
      {inner === undefined ? null : (
        <Nested>
          <ValueFields {...props} draft={inner} onChange={onSet} typed={of} />
        </Nested>
      )}
    </Chosen>
  );
}

/** An optional field the type lets be left out: left empty, its key is not sent. */
function LeftOutOptional(props: FieldProps & { readonly of: Typed }): ReactNode {
  const { draft, onChange } = props;
  const given = draft.kind === 'defaulted' ? draft.of : undefined;
  return (
    <Optional
      {...props}
      inner={given?.kind === 'optional' ? given.of : undefined}
      onSet={(inner) =>
        onChange({
          kind: 'defaulted',
          of: inner === undefined ? undefined : { kind: 'optional', of: inner },
        })
      }
    />
  );
}

const NONE = 'none';
const DEFAULT = 'its default';
const SET = 'a value';
const REMOVE = 'Remove';

/** A field with a default: left to it, or typed in as a value of `of`. */
function Settable(
  props: FieldProps & {
    readonly kind: 'defaulted';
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
                typed={within(typed, itemSchema(shape, at))}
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
              onPress={() =>
                changed([...items, emptyDraft(within(typed, itemSchema(shape, items.length)))])
              }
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
  const fields = variantFields(shape, chosen);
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

/** A struct's fields: under its name, or as the form's own where the struct is all it asks for. */
function StructFields(props: FieldProps & { readonly fields: readonly FieldShape[] }): ReactNode {
  const { label, path, typed, draft, onChange, problems } = props;
  const fields = (
    <FieldsOf
      drafts={draft.kind === 'fields' ? draft.fields : {}}
      fields={props.fields}
      onChange={(next) => onChange({ kind: 'fields', fields: next })}
      path={path}
      problems={problems}
      typed={typed}
    />
  );
  return props.isWhole === true ? (
    fields
  ) : (
    <Labelled hint={typeWords(typed)} label={label} problem={problems.get(path)}>
      <Nested>{fields}</Nested>
    </Labelled>
  );
}

/** The fields of the value `draft` holds, of the type `typed`. */
export function ValueFields(props: FieldProps): ReactNode {
  const { label, typed, draft, onChange } = props;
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
      return (
        <Optional
          {...props}
          inner={draft.kind === 'optional' ? draft.of : undefined}
          of={within(typed, shape.of)}
          onSet={(of) => onChange({ kind: 'optional', of })}
        />
      );
    case 'array':
    case 'tuple':
      return <Items {...props} shape={shape} />;
    case 'map':
      return <Entries {...props} shape={shape} />;
    case 'struct':
      return <StructFields {...props} fields={shape.fields} />;
    case 'enum':
      return <Variants {...props} shape={shape} />;
    default:
      return <TextValue {...props} />;
  }
}
