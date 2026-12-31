/**
 * What a schema of a program's interface says a value is (../interface.ts), as the one reading the
 * forms and the printing of values of a page go by, and whatever else reads a type off a schema.
 *
 * - **The dialect is the toolchain's own, and closed** (schemas/schema-dialect.ts): the interface's
 *   schemas are written by one writer, for the language's types, so each kind of type has one
 *   spelling. A schema in no such spelling is `any`: a form takes its JSON as text and a value
 *   prints as JSON.
 * - **A named type is read through its name** (into the interface's `types`), which is
 *   where a struct's and an enum's names come from: the JSON of a value carries neither.
 * - **A struct's and a variant's fields are in the order declared.**
 * - **An integer that may be the string of its digits** (`@JsonBigInt`) is an integer here, since
 *   the page keeps every integer as its digits.
 */

import { variantTagKey } from '../../../foundation/language/well-known/variants.ts';
import { ownName } from '../../keys/spelled-names.ts';
import type { JsonValue, ProgramInterface } from '../interface.ts';
import { dialect, isStated, listOf, type Stated } from './schema-dialect.ts';

/** A schema with the named types its `$ref`s lead to: one direction of an interface's. */
export interface Typed {
  readonly schema: JsonValue;
  readonly types: ProgramInterface['types']['read' | 'write'];
}

export interface FieldShape {
  readonly name: string;
  readonly schema: JsonValue;
  /** Whether its key must be there; a key that may be left out is a field with a default. */
  readonly required: boolean;
}

interface VariantShape {
  readonly name: string;
  readonly fields: readonly FieldShape[];
}

export type Shape =
  | { readonly kind: 'int' | 'float' | 'decimal' | 'time' | 'bool' | 'string' | 'none' | 'any' }
  | { readonly kind: 'optional'; readonly of: JsonValue }
  | { readonly kind: 'array'; readonly items: JsonValue }
  | { readonly kind: 'map'; readonly values: JsonValue }
  | { readonly kind: 'tuple'; readonly items: readonly JsonValue[] }
  | {
      readonly kind: 'struct';
      readonly name: string | undefined;
      /** The schema of each type argument it was written with, a named type's alone. */
      readonly typeArguments: readonly JsonValue[];
      readonly fields: readonly FieldShape[];
    }
  | {
      readonly kind: 'enum';
      readonly name: string | undefined;
      readonly typeArguments: readonly JsonValue[];
      readonly variants: readonly VariantShape[];
    }
  | { readonly kind: 'literals'; readonly values: readonly JsonValue[] };

/** The fields of an object schema but the tag `but`, in the order declared. */
function fieldsOf(schema: Stated, but?: string): FieldShape[] {
  const required = new Set(listOf(schema.required));
  const properties = isStated(schema.properties) ? schema.properties : {};
  return dialect.declaredOrder.of(schema, properties).flatMap((name) => {
    const field = properties[name];
    return field === undefined || name === but
      ? []
      : [{ name, schema: field, required: required.has(name) }];
  });
}

function variantOf(schema: JsonValue): VariantShape | undefined {
  const tag = isStated(schema) && isStated(schema.properties) && schema.properties[variantTagKey];
  const name = isStated(tag) ? tag.const : undefined;
  return isStated(schema) && typeof name === 'string'
    ? { name, fields: fieldsOf(schema, variantTagKey) }
    : undefined;
}

const primitives: Readonly<Record<string, Shape>> = {
  integer: { kind: 'int' },
  boolean: { kind: 'bool' },
  string: { kind: 'string' },
  null: { kind: 'none' },
};

function typedShape(schema: Stated, name: string | undefined): Shape {
  const { type } = schema;
  if (type === 'array') {
    return Array.isArray(schema.prefixItems)
      ? { kind: 'tuple', items: listOf(schema.prefixItems) }
      : { kind: 'array', items: schema.items ?? {} };
  }
  if (type === 'object') {
    return schema.additionalProperties === undefined
      ? {
          kind: 'struct',
          name,
          typeArguments: dialect.typeArguments.of(schema),
          fields: fieldsOf(schema),
        }
      : { kind: 'map', values: schema.additionalProperties };
  }
  return (typeof type === 'string' ? primitives[type] : undefined) ?? { kind: 'any' };
}

/** What `typed` says a value is; `name` is the named type it was reached through. */
export function shapeOf({ schema, types }: Typed, name?: string): Shape {
  if (!isStated(schema)) {
    return { kind: 'any' };
  }
  const key = dialect.named.key(schema);
  if (key !== undefined) {
    const named = types[key];
    return named === undefined ? { kind: 'any' } : shapeOf({ schema: named, types }, ownName(key));
  }
  if (Array.isArray(schema.oneOf)) {
    const variants = listOf(schema.oneOf).map(variantOf);
    return variants.every((variant) => variant !== undefined)
      ? { kind: 'enum', name, typeArguments: dialect.typeArguments.of(schema), variants }
      : { kind: 'any' };
  }
  const inner = dialect.optional.inner(schema);
  if (inner !== undefined) {
    return { kind: 'optional', of: inner };
  }
  if (dialect.bigInt.is(schema)) {
    return { kind: 'int' };
  }
  if (dialect.float.is(schema)) {
    return { kind: 'float' };
  }
  if (dialect.decimal.is(schema)) {
    return { kind: 'decimal' };
  }
  if (dialect.time.is(schema)) {
    return { kind: 'time' };
  }
  if (Array.isArray(schema.enum)) {
    return { kind: 'literals', values: listOf(schema.enum) };
  }
  return typedShape(schema, name);
}

/** The fields of the variant `name` of `shape`; none where it is no enum, or has no such variant. */
export function variantFields(shape: Shape, name: string | undefined): readonly FieldShape[] {
  const variants = shape.kind === 'enum' ? shape.variants : [];
  return variants.find((variant) => variant.name === name)?.fields ?? [];
}

/** The schema of the item at `at` of a list of `shape`: a tuple's by its place, an array's one. */
export function itemSchema(shape: Shape, at: number): JsonValue {
  if (shape.kind === 'tuple') {
    return shape.items[at] ?? {};
  }
  return shape.kind === 'array' ? shape.items : {};
}

const unknownTypes: Typed['types'] = {};

/** A value of no known type: it prints, and is filled in, as its JSON alone says. */
export const untyped: Typed = { schema: {}, types: unknownTypes };

/** The type `schema` names within `typed`'s named types. */
export const within = (typed: Typed, schema: JsonValue): Typed => ({ schema, types: typed.types });
