/**
 * How a program's interface spells a type as a JSON Schema (../interface.ts), wherever JSON Schema
 * leaves a choice or says nothing: each spelling's writer beside its reader, so what writes the
 * schemas (compiler/lowering/synthesized/boundary/program-interface/json-schemas.ts) and what reads
 * a type back off one (interface-shape.ts) cannot disagree on it. What JSON Schema says one way
 * alone (an array's `items`, an enum's `oneOf`) each side writes and reads itself.
 *
 * - **A keyword of its own** (`propertyOrder`, `typeArguments`) is no validator's: it is ignored by
 *   what checks a value, and read by what writes one for a person.
 * - A reader takes any schema and answers `undefined` for one spelled otherwise: a page may hold a
 *   schema of another writer.
 */

import type { JsonValue } from '../interface.ts';

/** A JSON Schema: a JSON value, kept apart by its name from the values it describes. */
export type JsonSchema = JsonValue;

/** A schema saying something: an object of keywords. */
export interface Stated {
  readonly [keyword: string]: JsonSchema;
}

export const isStated = (schema: JsonSchema | undefined): schema is Stated =>
  typeof schema === 'object' && schema !== null && !Array.isArray(schema);

/** The items of `value`, a keyword's; none where it is no list. */
export const listOf = (value: JsonSchema | undefined): readonly JsonSchema[] =>
  Array.isArray(value) ? (value as readonly JsonSchema[]) : [];

/** `name` as one token of a JSON pointer (RFC 6901). */
export const pointerToken = (name: string): string =>
  name.replaceAll('~', '~0').replaceAll('/', '~1');

const refPrefix = '#/$defs/';

/** A named type, by its key in the interface's `types`, which a reader gives as `$defs`. */
const named = {
  schema: (key: string): JsonSchema => ({ $ref: `${refPrefix}${pointerToken(key)}` }),
  /** The key of the named type `schema` refers to. */
  key: ({ $ref: ref }: Stated): string | undefined =>
    typeof ref === 'string'
      ? ref.slice(refPrefix.length).replaceAll('~1', '/').replaceAll('~0', '~')
      : undefined,
};

/**
 * The type arguments a named type was written with, each a schema, so a type is written whole
 * (`Box<Leave>`) with no reading of its key.
 */
const typeArguments = {
  /** `schema`, a named type's, listing `given` where there are any. */
  listed: (schema: JsonSchema, given: readonly JsonSchema[]): JsonSchema =>
    given.length > 0 && isStated(schema) ? { ...schema, typeArguments: given } : schema,
  of: (schema: Stated): readonly JsonSchema[] => listOf(schema.typeArguments),
};

/**
 * The order a declaration writes its fields in, which `properties`, sorted by key as every object
 * of a persisted format is, doesn't say.
 */
const declaredOrder = {
  /** What an object's schema says of the order of `keys`; nothing where no declaration wrote them. */
  stated: (keys: readonly string[] | undefined): Stated =>
    keys === undefined ? {} : { propertyOrder: keys },
  /** The keys of `schema`'s `properties` in that order, any it leaves out after. */
  of: (schema: Stated, properties: Stated): readonly string[] => [
    ...new Set([
      ...listOf(schema.propertyOrder).filter((key) => typeof key === 'string'),
      ...Object.keys(properties),
    ]),
  ],
};

/** An optional: what it may hold, or `null`. */
const optional = {
  schema: (of: JsonSchema): JsonSchema => ({ anyOf: [of, { type: 'null' }] }),
  /** The schema of what `schema`, an optional's, may hold. */
  inner: (schema: Stated): JsonSchema | undefined => {
    const [of, none, ...more] = listOf(schema.anyOf);
    return isStated(none) && none.type === 'null' && more.length === 0 ? of : undefined;
  },
};

const digits: JsonSchema = { type: 'string', pattern: '^-?[0-9]+$' };
const isDigits = (schema: JsonSchema | undefined): boolean =>
  isStated(schema) && schema.type === 'string' && typeof schema.pattern === 'string';

/** An `Int` crossing as the string of its digits (`@JsonBigInt`, §17.4), read from an integer too. */
const bigInt = {
  write: digits,
  read: { anyOf: [{ type: 'integer' }, digits] } as JsonSchema,
  is: (schema: Stated): boolean => {
    const [integer, string, ...more] = listOf(schema.anyOf);
    const isEither = isStated(integer) && integer.type === 'integer' && isDigits(string);
    return isDigits(schema) || (isEither && more.length === 0);
  },
};

/** A `Float`, whose NaN and infinities are written `null`. */
const float = {
  write: { type: ['number', 'null'] } as JsonSchema,
  read: { type: 'number' } as JsonSchema,
  is: ({ type }: Stated): boolean =>
    type === 'number' || (Array.isArray(type) && type[0] === 'number'),
};

/** A `Decimal`, which crosses as its text: its literal, so a reader writes it with no quotes. */
const decimal = {
  schema: { type: 'string', format: 'decimal' } as JsonSchema,
  is: ({ type, format }: Stated): boolean => type === 'string' && format === 'decimal',
};

/**
 * A `Time`, which crosses as its ISO 8601 text, so a reader writes it as a time and not as text.
 * Never JSON Schema's own `date-time`, which validators hold a text to and which is narrower than
 * `Time.parse` (an offset to the second, a year of six digits): it would refuse what a program takes.
 */
const time = {
  schema: { type: 'string', format: 'time-point' } as JsonSchema,
  is: ({ type, format }: Stated): boolean => type === 'string' && format === 'time-point',
};

/** The spellings, each with its writer and its reader (the banner). */
export const dialect = {
  named,
  typeArguments,
  declaredOrder,
  optional,
  bigInt,
  float,
  decimal,
  time,
} as const;
