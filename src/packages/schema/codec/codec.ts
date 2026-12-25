/**
 * A value of the `/std/package` schema both ways (proposal 18): a struct or an enum is one table of
 * its fields, each naming the codec that reads it from a constant's data and writes it as source,
 * so a field is stated once and its reader and its writer can't drift apart.
 *
 * - **Reading goes on past a problem** (../data-decoding.ts): a struct reads every field and a map
 *   every entry, each reporting what is wrong with it, and a struct builds its value only where
 *   none of them reported. So what a codec gives after reporting is never read, and a field that
 *   holds none (`optionalText`) may read as undefined.
 * - **A field is left out of the source** where its codec writes nothing: one at the schema's
 *   default (`defaulted`), which reading it back gives again.
 * - **A table is checked against the TypeScript type it reads:** a field or a variant missing from
 *   it, or one the type lacks, fails to compile.
 */

import type { Diagnostic } from '../../../foundation/diagnostics/diagnostic.ts';
import type { ConstantData, DataPath } from '../../../foundation/language/values/constant-data.ts';
import { unreachable } from '../../../foundation/structures/unreachable.ts';
import type { Span } from '../../../foundation/text/span.ts';
import type { Decoding, Fields } from '../data-decoding.ts';
import {
  type SchemaType,
  type WrittenFields,
  type WrittenStruct,
  type WrittenValue,
  type WrittenVariant,
  writtenString,
} from '../schema-text.ts';

/** How a value is read from `data` at `path`, and how source writes it. */
export interface Codec<Value, Written extends WrittenValue | undefined = WrittenValue> {
  readonly read: (
    decoding: Decoding,
    data: ConstantData | undefined,
    path: DataPath,
  ) => Value | undefined;
  readonly write: (value: Value) => Written;
}

/** Reads the text at `path`, a String's or a map key's, reporting what makes it no value. */
export type TextReader<Value> = (
  decoding: Decoding,
  text: string,
  path: DataPath,
) => Value | undefined;

/** The codec of each field of a struct or a variant, in the order source writes them. */
type FieldCodecs<Value> = {
  readonly [Name in keyof Value]: Codec<Value[Name], WrittenValue | undefined>;
};

/** A variant's name in the schema, and its fields. */
type Variant<Body> = readonly [name: string, fields: FieldCodecs<Body>];

/** Each variant of an enum, by the `kind` its value carries. */
type Variants<Value extends { readonly kind: string }> = {
  readonly [Kind in Value['kind']]: Variant<Omit<Extract<Value, { readonly kind: Kind }>, 'kind'>>;
};

/** The reader of text `build` makes a value of, reported by `invalid` where it makes none. */
export function checked<Value>(
  build: (text: string) => Value | undefined,
  invalid: (span: Span, text: string) => Diagnostic,
): TextReader<Value> {
  return (decoding, text, path) =>
    build(text) ?? decoding.report(path, (span) => invalid(span, text));
}

/** A String read by `read`. */
export function textOf<Value extends string>(read: TextReader<Value>): Codec<Value> {
  return {
    read: (decoding, data, path) => {
      const text = decoding.string(data, path);
      return text === undefined ? undefined : read(decoding, text, path);
    },
    write: writtenString,
  };
}

/** A String of any text. */
export const anyText: Codec<string> = textOf((_, read) => read);

/** A `String?`: none reads as undefined, and is left out. */
export const optionalText: Codec<string | undefined, WrittenValue | undefined> = {
  read: (decoding, data, path) =>
    data?.kind === 'primitive' && data.value === null ? undefined : decoding.string(data, path),
  write: (value) => (value === undefined ? undefined : writtenString(value)),
};

export const anyTexts: Codec<readonly string[]> = {
  read: (decoding, data, path) => decoding.strings(data, path),
  write: (values) => ({ kind: 'list', items: values.map(writtenString) }),
};

/** `codec`, left out where it writes an empty text, list or map: the schema's default there. */
export function defaulted<Value>(codec: Codec<Value>): Codec<Value, WrittenValue | undefined> {
  return {
    read: codec.read,
    write: (value) => {
      const written = codec.write(value);
      const isEmpty =
        (written.kind === 'string' && written.value === '') ||
        (written.kind === 'list' && written.items.length === 0) ||
        (written.kind === 'map' && written.entries.length === 0);
      return isEmpty ? undefined : written;
    },
  };
}

/**
 * A `Map` by String keys, each read by `key`. An entry whose key or value can't be read is left
 * out. Two keys alike once read are one entry written twice: `duplicate` reports the second where
 * given, else it stands for both.
 */
export function mapOf<Key extends string, Value extends object>(
  key: TextReader<Key>,
  value: Codec<Value>,
  duplicate?: (span: Span, key: Key) => Diagnostic,
): Codec<ReadonlyMap<Key, Value>> {
  return {
    read: (decoding, data, path) => {
      const read = new Map<Key, Value>();
      for (const entry of decoding.entries(data, path)) {
        const name = key(decoding, entry.key, entry.keyPath);
        const item = value.read(decoding, entry.value, entry.path);
        if (duplicate !== undefined && name !== undefined && read.has(name)) {
          decoding.report(entry.keyPath, (span) => duplicate(span, name));
        } else if (name !== undefined && item !== undefined) {
          read.set(name, item);
        }
      }
      return read;
    },
    write: (entries) => ({
      kind: 'map',
      entries: [...entries].map(([name, item]) => [name, value.write(item)] as const),
    }),
  };
}

/** The struct `type` of the schema, read into a `Value` and written from one. */
export function struct<Value>(
  type: SchemaType,
  fields: FieldCodecs<Value>,
): Codec<Value, WrittenStruct> {
  return {
    read: (decoding, data, path) => {
      const read = decoding.fields(data, path, `a ${type}`);
      return read === undefined ? undefined : valuesOf(read, fields);
    },
    write: (value) => ({ kind: 'struct', type, fields: writtenFields(value, fields) }),
  };
}

/** The enum `type` of the schema, read into the member of `Value` its variant is. */
export function variants<Value extends { readonly kind: string }>(
  type: SchemaType,
  cases: Variants<Value>,
): Codec<Value, WrittenVariant> {
  // Each variant's fields are those of its own member of `Value`, which no type here can say.
  const all = Object.entries(cases) as [string, Variant<Value>][];
  return {
    read: (decoding, data, path) => {
      const found =
        data?.kind === 'variant' ? all.find(([, [name]]) => name === data.name) : undefined;
      const read = found === undefined ? undefined : decoding.fields(data, path, `a ${type}`);
      if (found === undefined || read === undefined) {
        return found === undefined ? decoding.expected(path, `a ${type}`) : undefined;
      }
      const [kind, [, fields]] = found;
      const values = valuesOf(read, fields);
      return values === undefined ? undefined : ({ ...values, kind } as Value);
    },
    write: (value) => {
      const [, [name, fields]] =
        all.find(([kind]) => kind === value.kind) ??
        unreachable(`${type} has no variant for a ${value.kind}.`);
      return { kind: 'variant', type, name, fields: writtenFields(value, fields) };
    },
  };
}

/** The value `codecs` read of `fields`, every one of them read; undefined where one reported. */
function valuesOf<Value>(fields: Fields, codecs: FieldCodecs<Value>): Value | undefined {
  const { decoding } = fields;
  const before = decoding.problems.length;
  const read = namesOf(codecs).map(
    (name) => [name, codecs[name].read(decoding, fields.data(name), fields.pathOf(name))] as const,
  );
  return decoding.problems.length > before ? undefined : (Object.fromEntries(read) as Value);
}

/** The fields of `value` as `codecs` write them, those written as nothing left out. */
function writtenFields<Value>(value: Value, codecs: FieldCodecs<Value>): WrittenFields {
  return namesOf(codecs).flatMap((name) => {
    const written = codecs[name].write(value[name]);
    return written === undefined ? [] : [[name, written] as const];
  });
}

function namesOf<Value>(codecs: FieldCodecs<Value>): readonly (keyof Value & string)[] {
  return Object.keys(codecs) as (keyof Value & string)[];
}
