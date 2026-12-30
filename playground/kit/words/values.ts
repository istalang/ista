/**
 * A program's value in the page's words: as Ista writes it (docs/work/playground/design.md §10),
 * so `Ok("sent")` and `Leave{employee: "sara", days: 3}`, never the JSON that crossed.
 *
 * - **The type is where the names come from:** a struct's JSON has no name and an enum's only its
 *   variant's, so a value is written with its schema where the page has one (a call's arguments,
 *   a start's result). With none, a struct is written `{…}` and the rest as its JSON says.
 * - **A whole number is exact at any size:** the text is decoded with every whole number a
 *   `BigInt` (`@istalang/ista/json`), never through a double.
 */

import { decodeJson } from '@istalang/ista/json';
import type { JsonText } from '@istalang/ista/playground';
import {
  type FieldShape,
  type Shape,
  shapeOf,
  type Typed,
  variantTagKey,
  within,
} from '@istalang/ista/playground';

type Fields = Readonly<Record<string, unknown>>;

const isFields = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The value `text` holds, every whole number a `BigInt`; undefined where it is no JSON. */
export function decoded(text: JsonText): unknown {
  try {
    return decodeJson(text, undefined, 'exact');
  } catch {
    return undefined;
  }
}

function named(fields: Fields, shapes: readonly FieldShape[], typed: Typed): string[] {
  const schemas = new Map(shapes.map((field) => [field.name, field.schema]));
  return Object.entries(fields)
    .filter(([name]) => name !== variantTagKey)
    .map(
      ([name, value]) => `${name}: ${writtenValue(value, within(typed, schemas.get(name) ?? {}))}`,
    );
}

/** A variant: its name alone, its one field by position, or its fields by name. */
function variant(fields: Fields, shapes: readonly FieldShape[], typed: Typed): string {
  const name = String(fields[variantTagKey]);
  const given = named(fields, shapes, typed);
  if (given.length === 0) {
    return name;
  }
  const [only] = Object.entries(fields).filter(([key]) => key !== variantTagKey);
  return given.length === 1 && only !== undefined
    ? `${name}(${writtenValue(only[1], within(typed, shapes[0]?.schema ?? {}))})`
    : `${name}(${given.join(', ')})`;
}

function object(fields: Fields, shape: Shape, typed: Typed): string {
  if (shape.kind === 'map') {
    const entries = Object.entries(fields).map(
      ([key, value]) =>
        `${JSON.stringify(key)}: ${writtenValue(value, within(typed, shape.values))}`,
    );
    return entries.length === 0 ? '[:]' : `[${entries.join(', ')}]`;
  }
  if (typeof fields[variantTagKey] === 'string') {
    const variants = shape.kind === 'enum' ? shape.variants : [];
    const shapes = variants.find(({ name }) => name === fields[variantTagKey])?.fields ?? [];
    return variant(fields, shapes, typed);
  }
  const struct = shape.kind === 'struct' ? shape : undefined;
  return `${struct?.name ?? ''}{${named(fields, struct?.fields ?? [], typed).join(', ')}}`;
}

function list(items: readonly unknown[], shape: Shape, typed: Typed): string {
  if (shape.kind === 'tuple') {
    const parts = items.map((item, at) => writtenValue(item, within(typed, shape.items[at] ?? {})));
    return `(${parts.join(', ')})`;
  }
  const of = shape.kind === 'array' ? shape.items : {};
  return `[${items.map((item) => writtenValue(item, within(typed, of))).join(', ')}]`;
}

/** A float is written with its point, so it never reads as an `Int`. */
export const float = (value: number | bigint): string =>
  typeof value === 'bigint' || Number.isInteger(value) ? `${value}.0` : String(value);

/**
 * `value`, decoded with exact whole numbers, as Ista writes a value of `typed`. The type is always
 * said, `untyped` where there is none: one left out by oversight would still print, wrongly.
 */
export function writtenValue(value: unknown, typed: Typed): string {
  const shape = shapeOf(typed);
  if (shape.kind === 'optional' && value !== null) {
    return writtenValue(value, within(typed, shape.of));
  }
  if (value === null || value === undefined) {
    // One JSON `null` for two values: the unit where the type is `Unit`, else an optional's none.
    return shape.kind === 'none' ? '()' : 'none';
  }
  if (typeof value === 'number' || typeof value === 'bigint') {
    return shape.kind === 'float' ? float(value) : String(value);
  }
  if (Array.isArray(value)) {
    return list(value, shape, typed);
  }
  return isFields(value) ? object(value, shape, typed) : JSON.stringify(value);
}

/** The value `text` holds as Ista writes a value of `typed`; the text itself where it is no JSON. */
export function written(text: JsonText, typed: Typed): string {
  const value = decoded(text);
  return value === undefined ? text : writtenValue(value, typed);
}
