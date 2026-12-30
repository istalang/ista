/**
 * A value being typed in (docs/arch/playground-plugins.md): what a form holds between
 * keystrokes, for any type a program's interface describes, and the value it makes once it can.
 *
 * - **A draft is text where the person types and structure where the type has it,** so a half
 *   typed number is kept as typed, and a struct's fields, an array's items and an enum's variants
 *   are each a draft of their own.
 * - **A whole number travels as text:** it is read from its digits to a `BigInt`, never through a
 *   JavaScript number, so one of any size is given to the program as typed.
 * - **Nothing is guessed:** an empty `Int` or an unchosen `Bool` is a problem said beside its
 *   field, never a zero or a false.
 * - **A field with a default is left to it or given, and the draft says which:** left, its key
 *   is not sent, so the program's default stands; given, whatever is typed is sent, an empty
 *   text, an empty array and none included. Emptiness never stands for "left out".
 * - **A recursive type costs nothing until used:** an optional's and a variant's inner drafts are
 *   made when chosen.
 * - A type the dialect has no spelling for is typed in as JSON.
 */

import { decodeJson, encodeJson } from '@istalang/ista/json';
import {
  type FieldShape,
  itemSchema,
  type Shape,
  shapeOf,
  type Typed,
  variantFields,
  variantTagKey,
  within,
} from '@istalang/ista/playground';

export type Draft =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'bool'; readonly value: boolean | undefined }
  | { readonly kind: 'none' }
  | { readonly kind: 'optional'; readonly of: Draft | undefined }
  /** A field with a default: left to it, or given `of`. */
  | { readonly kind: 'defaulted'; readonly of: Draft | undefined }
  | { readonly kind: 'items'; readonly items: readonly Draft[] }
  | {
      readonly kind: 'entries';
      readonly entries: readonly { readonly key: string; readonly value: Draft }[];
    }
  | { readonly kind: 'fields'; readonly fields: Readonly<Record<string, Draft>> }
  | {
      readonly kind: 'variant';
      readonly chosen: string | undefined;
      readonly fields: Readonly<Record<string, Draft>>;
    };

/**
 * The draft of a field of a value of `typed` holding `given`: one with a default is left to it
 * where nothing is given, any other begins empty.
 */
export function fieldDraft({ schema, required }: FieldShape, typed: Typed, given?: Draft): Draft {
  if (!required) {
    return { kind: 'defaulted', of: given };
  }
  return given ?? emptyDraft(within(typed, schema));
}

const fieldDrafts = (fields: readonly FieldShape[], typed: Typed): Record<string, Draft> =>
  Object.fromEntries(fields.map((field) => [field.name, fieldDraft(field, typed)]));

const emptyOf: {
  readonly [Kind in Shape['kind']]: (shape: Shape & { kind: Kind }, typed: Typed) => Draft;
} = {
  int: () => ({ kind: 'text', text: '' }),
  float: () => ({ kind: 'text', text: '' }),
  decimal: () => ({ kind: 'text', text: '' }),
  string: () => ({ kind: 'text', text: '' }),
  any: () => ({ kind: 'text', text: '' }),
  literals: () => ({ kind: 'text', text: '' }),
  bool: () => ({ kind: 'bool', value: undefined }),
  none: () => ({ kind: 'none' }),
  optional: () => ({ kind: 'optional', of: undefined }),
  array: () => ({ kind: 'items', items: [] }),
  map: () => ({ kind: 'entries', entries: [] }),
  tuple: ({ items }, typed) => ({
    kind: 'items',
    items: items.map((item) => emptyDraft(within(typed, item))),
  }),
  struct: ({ fields }, typed) => ({ kind: 'fields', fields: fieldDrafts(fields, typed) }),
  enum: () => ({ kind: 'variant', chosen: undefined, fields: {} }),
};

/** The draft of a value of `typed` with nothing typed in yet. */
export function emptyDraft(typed: Typed): Draft {
  const shape = shapeOf(typed);
  return (emptyOf[shape.kind] as (shape: Shape, typed: Typed) => Draft)(shape, typed);
}

/** The draft of the variant `name` of `typed` once chosen: its fields empty. */
export function chosenVariant(typed: Typed, name: string): Draft {
  return {
    kind: 'variant',
    chosen: name,
    fields: fieldDrafts(variantFields(shapeOf(typed), name), typed),
  };
}

type Fields = Readonly<Record<string, unknown>>;

const fieldsOfValue = (value: unknown): Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Fields) : {};

const itemsOfValue = (value: unknown): readonly unknown[] => (Array.isArray(value) ? value : []);

function fieldDraftsOf(
  value: unknown,
  fields: readonly FieldShape[],
  typed: Typed,
): Record<string, Draft> {
  const given = fieldsOfValue(value);
  return Object.fromEntries(
    fields.map((field) => {
      const { name, schema } = field;
      const of = Object.hasOwn(given, name)
        ? draftOf(given[name], within(typed, schema))
        : undefined;
      return [name, fieldDraft(field, typed, of)];
    }),
  );
}

/** The draft of `value`, decoded with exact whole numbers, as a value of `typed`. */
export function draftOf(value: unknown, typed: Typed): Draft {
  const shape = shapeOf(typed);
  switch (shape.kind) {
    case 'int':
    case 'float':
    case 'decimal':
    case 'string':
      return { kind: 'text', text: String(value) };
    case 'any':
      return { kind: 'text', text: encodeJson(value) };
    case 'literals':
      return { kind: 'text', text: encodeJson(value) };
    case 'bool':
      return { kind: 'bool', value: value === true };
    case 'none':
      return { kind: 'none' };
    case 'optional':
      return {
        kind: 'optional',
        of: value === null ? undefined : draftOf(value, within(typed, shape.of)),
      };
    case 'array':
      return {
        kind: 'items',
        items: itemsOfValue(value).map((item) => draftOf(item, within(typed, shape.items))),
      };
    case 'tuple':
      return {
        kind: 'items',
        items: shape.items.map((item, at) => draftOf(itemsOfValue(value)[at], within(typed, item))),
      };
    case 'map':
      return {
        kind: 'entries',
        entries: Object.entries(fieldsOfValue(value)).map(([key, entry]) => ({
          key,
          value: draftOf(entry, within(typed, shape.values)),
        })),
      };
    case 'struct':
      return { kind: 'fields', fields: fieldDraftsOf(value, shape.fields, typed) };
    default: {
      const chosen = String(fieldsOfValue(value)[variantTagKey]);
      return {
        kind: 'variant',
        chosen,
        fields: fieldDraftsOf(value, variantFields(shape, chosen), typed),
      };
    }
  }
}

/** What is wrong with a draft, by the path of the field it is said beside (`''` the whole). */
export type Problems = ReadonlyMap<string, string>;

/** A draft read: its value, or nothing while a field has a problem. */
export interface Filled {
  /** The value, whole numbers as `BigInt`s; undefined while there are problems. */
  readonly value: unknown;
  readonly problems: Problems;
}

/** The path of the part `part` under `path`. */
export const under = (path: string, part: string | number): string =>
  path === '' ? String(part) : `${path}.${part}`;

const whole = /^-?\d+$/u;
/** A `Decimal` as `Decimal.parse` reads one (decimal.ista): digits, a `-` and a fraction at most. */
const decimalDigits = /^-?\d+(?:\.\d+)?$/u;
// Digits with a point or an exponent, as a Float is written. Never `Number` alone as the test:
// it reads `0x10`, `0b1` and `Infinity` too.
const decimal = /^-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/iu;
const missing = Symbol('missing');

/** The parts read, or `missing` where one of them is. */
const allRead = <Made extends readonly unknown[] | Readonly<Record<string, unknown>>>(
  made: Made,
) => (Object.values(made).includes(missing) ? missing : made);

class Reading {
  readonly problems = new Map<string, string>();

  #problem(path: string, message: string): typeof missing {
    this.problems.set(path, message);
    return missing;
  }

  #text(text: string, shape: Shape, path: string): unknown {
    const typed = text.trim();
    switch (shape.kind) {
      case 'int':
        return whole.test(typed) ? BigInt(typed) : this.#problem(path, 'An Int, like 3');
      case 'float':
        return decimal.test(typed) && Number.isFinite(Number(typed))
          ? Number(typed)
          : this.#problem(path, 'A Float, like 2.5');
      case 'decimal':
        return decimalDigits.test(typed) ? typed : this.#problem(path, 'A Decimal, like 84.80');
      case 'string':
        return text;
      case 'literals':
        return (
          shape.values.find((value) => encodeJson(value) === text) ??
          this.#problem(path, 'Choose one')
        );
      default:
        try {
          return decodeJson(typed, undefined, 'exact');
        } catch {
          return this.#problem(path, 'JSON, like {"key": 1} or "text"');
        }
    }
  }

  #fields(
    drafts: Readonly<Record<string, Draft>>,
    fields: readonly FieldShape[],
    typed: Typed,
    path: string,
  ): unknown {
    return allRead(
      Object.fromEntries(
        fields.flatMap((field) => {
          const { name, schema } = field;
          const draft = drafts[name] ?? fieldDraft(field, typed);
          const given = draft.kind === 'defaulted' ? draft.of : draft;
          // A field left to its default is not sent: the program's default stands.
          return given === undefined
            ? []
            : [[name, this.read(given, within(typed, schema), under(path, name))]];
        }),
      ),
    );
  }

  #entries(draft: Draft & { kind: 'entries' }, shape: Shape, typed: Typed, path: string): unknown {
    const values = shape.kind === 'map' ? shape.values : {};
    // A Map, since a key is any text: an object's own would answer for `toString` too.
    const made = new Map<string, unknown>();
    for (const [at, { key, value }] of draft.entries.entries()) {
      made.set(
        key,
        made.has(key)
          ? this.#problem(under(path, at), `The key "${key}" is there twice`)
          : this.read(value, within(typed, values), under(path, at)),
      );
    }
    return allRead(Object.fromEntries(made));
  }

  #variant(draft: Draft & { kind: 'variant' }, shape: Shape, typed: Typed, path: string): unknown {
    const { chosen } = draft;
    if (shape.kind !== 'enum' || !shape.variants.some(({ name }) => name === chosen)) {
      return this.#problem(path, 'Choose one');
    }
    const fields = this.#fields(draft.fields, variantFields(shape, chosen), typed, path);
    return fields === missing ? missing : { [variantTagKey]: chosen, ...(fields as Fields) };
  }

  /** The value of `draft` as a value of `typed`, or `missing` with its problems noted. */
  read(draft: Draft, typed: Typed, path: string): unknown {
    const shape = shapeOf(typed);
    switch (draft.kind) {
      case 'text':
        return this.#text(draft.text, shape, path);
      case 'bool':
        return draft.value ?? this.#problem(path, 'Choose true or false');
      case 'none':
        return null;
      case 'optional':
        return draft.of === undefined || shape.kind !== 'optional'
          ? null
          : this.read(draft.of, within(typed, shape.of), path);
      case 'defaulted':
        // Read by the struct holding it, which knows the field may be left out.
        return draft.of === undefined ? missing : this.read(draft.of, typed, path);
      case 'items':
        return allRead(
          draft.items.map((item, at) =>
            this.read(item, within(typed, itemSchema(shape, at)), under(path, at)),
          ),
        );
      case 'entries':
        return this.#entries(draft, shape, typed, path);
      case 'fields':
        return this.#fields(draft.fields, shape.kind === 'struct' ? shape.fields : [], typed, path);
      default:
        return this.#variant(draft, shape, typed, path);
    }
  }
}

/** `draft` read as a value of `typed`. */
export function filled(draft: Draft, typed: Typed): Filled {
  const reading = new Reading();
  const value = reading.read(draft, typed, '');
  return { value: value === missing ? undefined : value, problems: reading.problems };
}
