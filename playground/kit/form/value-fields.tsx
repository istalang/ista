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

import {
  type FieldShape,
  type Shape,
  shapeOf,
  type Typed,
  within,
} from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Input, Label, TextArea, TextField } from 'react-aria-components';
import { Button } from '../blocks/button.tsx';
import { Segmented } from '../blocks/segmented.tsx';
import { typeWords } from '../schema/type-words.ts';
import { chosenVariant, type Draft, emptyDraft, type Problems, typedJson, under } from './draft.ts';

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

const input =
  'min-h-[34px] w-full rounded-[7px] border border-line2 bg-bg px-2.5 py-1.5 font-mono text-[13px] text-ink small:min-h-11';

function Named({
  label,
  type,
  problem,
  children,
}: {
  readonly label: string;
  readonly type: string;
  readonly problem: string | undefined;
  readonly children: ReactNode;
}): ReactNode {
  return (
    <div className="grid gap-[5px] text-[13px] text-ink">
      <div>
        {label}
        <small className="ml-1.5 font-mono text-mute text-xs">{type}</small>
      </div>
      {children}
      {problem === undefined ? null : <div className="text-err">{problem}</div>}
    </div>
  );
}

function TextValue({ label, path, typed, draft, onChange, problems }: FieldProps): ReactNode {
  const shape = shapeOf(typed);
  const type = typeWords(typed);
  const problem = problems.get(path);
  return (
    <TextField
      className="grid gap-[5px] text-[13px] text-ink"
      isInvalid={problem !== undefined}
      onChange={(text) => onChange({ kind: 'text', text })}
      value={draft.kind === 'text' ? draft.text : ''}
    >
      <Label>
        {label}
        <small className="ml-1.5 font-mono text-mute text-xs">{type}</small>
      </Label>
      {shape.kind === 'any' ? (
        <TextArea className={input} rows={3} />
      ) : (
        <Input className={input} type="text" />
      )}
      {problem === undefined ? null : <div className="text-err">{problem}</div>}
    </TextField>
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
    <Named label={label} problem={problems.get(path)} type={typeWords(typed)}>
      <div>
        <Segmented
          choices={choices.map((id) => ({ id, title: id }))}
          chosen={chosen}
          label={label}
          onChoose={onChoose}
        />
      </div>
      {children}
    </Named>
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
  return fields.map(({ name, schema, required }) => (
    <ValueFields
      draft={drafts[name] ?? emptyDraft(within(typed, schema))}
      key={name}
      label={required ? name : `${name}, may be left out`}
      onChange={(draft) => onChange({ ...drafts, [name]: draft })}
      path={under(path, name)}
      problems={problems}
      typed={within(typed, schema)}
    />
  ));
}

const NONE = 'none';
const SET = 'a value';
const REMOVE = 'Remove';

function OptionalValue(
  props: FieldProps & { readonly shape: Shape & { kind: 'optional' } },
): ReactNode {
  const { label, typed, draft, onChange, shape } = props;
  const of = within(typed, shape.of);
  const inner = draft.kind === 'optional' ? draft.of : undefined;
  return (
    <Chosen
      {...props}
      choices={[NONE, SET]}
      chosen={inner === undefined ? NONE : SET}
      onChoose={(choice) =>
        onChange({ kind: 'optional', of: choice === NONE ? undefined : emptyDraft(of) })
      }
    >
      {inner === undefined ? null : (
        <Nested>
          <ValueFields
            {...props}
            draft={inner}
            label={label}
            onChange={(next) => onChange({ kind: 'optional', of: next })}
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
    <Named label={label} problem={problems.get(path)} type={typeWords(typed)}>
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
    </Named>
  );
}

function Entries(props: FieldProps & { readonly shape: Shape & { kind: 'map' } }): ReactNode {
  const { label, path, typed, draft, onChange, problems, shape } = props;
  const entries = draft.kind === 'entries' ? draft.entries : [];
  const values = within(typed, shape.values);
  const changed = (next: typeof entries) => onChange({ kind: 'entries', entries: next });
  return (
    <Named label={label} problem={problems.get(path)} type={typeWords(typed)}>
      <Nested>
        {entries.map((entry, at) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: an entry being typed has no identity but its place, its key changing as it is typed.
          <div className="flex flex-col gap-2" key={at}>
            <TextField
              className="grid gap-[5px] text-[13px] text-ink"
              onChange={(key) => changed(entries.with(at, { ...entry, key }))}
              value={entry.key}
            >
              <Label>{`${label} key ${at + 1}`}</Label>
              <Input className={input} type="text" />
            </TextField>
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
    </Named>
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
          choices={shape.values.map(typedJson)}
          chosen={draft.kind === 'text' && draft.text !== '' ? draft.text : undefined}
          onChoose={(text) => onChange({ kind: 'text', text })}
        />
      );
    case 'none':
      return (
        <Named label={label} problem={undefined} type={typeWords(typed)}>
          <div className="text-mute">{NONE}</div>
        </Named>
      );
    case 'optional':
      return <OptionalValue {...props} shape={shape} />;
    case 'array':
    case 'tuple':
      return <Items {...props} shape={shape} />;
    case 'map':
      return <Entries {...props} shape={shape} />;
    case 'struct':
      return (
        <Named label={label} problem={problems.get(path)} type={typeWords(typed)}>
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
        </Named>
      );
    case 'enum':
      return <Variants {...props} shape={shape} />;
    default:
      return <TextValue {...props} />;
  }
}
