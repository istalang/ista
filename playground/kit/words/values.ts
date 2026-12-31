/**
 * A program's value that crossed as JSON, in the page's words: as Ista writes it
 * (playground/README.md, Page rules), so `Ok("sent")` and `Leave{employee: "sara", days: 3}`,
 * never the JSON. It reads the JSON into the one written tree (written.ts).
 *
 * - **The type is where the names come from:** a struct's JSON has no name and an enum's only its
 *   variant's, so a value is written with its schema where the page has one (a call's arguments,
 *   a start's result). With none, an object is written `{…}` and the rest as its JSON says.
 * - **A struct's fields are its type's, in its order:** one the JSON leaves out is an optional
 *   left empty, written `none` as a `null` is.
 * - **A `Decimal` and a `Time` cross as their text,** which their schema says: the one is written as
 *   its literal, the other to the minute, as the record's reader writes it (recorded.ts).
 * - **A whole number is exact at any size:** the text is decoded with every whole number a
 *   `BigInt` (`@istalang/ista/json`), never through a double.
 */

import { decodeJson } from '@istalang/ista/json';
import type { JsonText } from '@istalang/ista/playground';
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
import { stamp } from './times.ts';
import {
  array,
  float,
  map,
  NONE,
  number,
  plain,
  struct,
  text,
  tuple,
  UNIT,
  untypedFields,
  variant,
  type Written,
  type WrittenPart,
  wordsOf,
} from './written.ts';

type Fields = Readonly<Record<string, unknown>>;

const isFields = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The value `text` holds, every whole number a `BigInt`; undefined where it is no JSON. */
export function decoded(json: JsonText): unknown {
  try {
    return decodeJson(json, undefined, 'exact');
  } catch {
    return undefined;
  }
}

/**
 * The fields of `fields` as `shapes` lists them, then any the type doesn't know as the JSON has
 * them: a field of the type the JSON leaves out is written too, as `none`.
 */
function named(fields: Fields, shapes: readonly FieldShape[], typed: Typed): WrittenPart[] {
  const known = new Set(shapes.map(({ name }) => name));
  const others = Object.keys(fields).filter((name) => name !== variantTagKey && !known.has(name));
  return [
    ...shapes.map(({ name, schema }) => ({
      label: name,
      value: writtenTree(fields[name], within(typed, schema)),
    })),
    ...others.map((name) => ({ label: name, value: writtenTree(fields[name], within(typed, {})) })),
  ];
}

function object(fields: Fields, shape: Shape, typed: Typed): Written {
  if (shape.kind === 'map') {
    return map(
      Object.entries(fields).map(
        ([key, value]) =>
          [JSON.stringify(key), writtenTree(value, within(typed, shape.values))] as const,
      ),
    );
  }
  const tag = fields[variantTagKey];
  if (typeof tag === 'string') {
    return variant(tag, named(fields, variantFields(shape, tag), typed));
  }
  return shape.kind === 'struct'
    ? struct(shape.name ?? '', named(fields, shape.fields, typed))
    : untypedFields(named(fields, [], typed));
}

function list(items: readonly unknown[], shape: Shape, typed: Typed): Written {
  const held = items.map((item, at) => writtenTree(item, within(typed, itemSchema(shape, at))));
  return shape.kind === 'tuple' ? tuple(held) : array(held);
}

/** `value`, a text, as the type it crossed as its text for writes it. */
function crossedText(value: string, { kind }: Shape): Written {
  if (kind === 'decimal') {
    return number(value);
  }
  const at = kind === 'time' ? Date.parse(value) : Number.NaN;
  return Number.isNaN(at) ? text(value) : plain(stamp(at));
}

/**
 * `value`, decoded with exact whole numbers, as the written tree of a value of `typed`. The type
 * is always said, `untyped` where there is none: one left out by oversight would still print,
 * wrongly.
 */
function writtenTree(value: unknown, typed: Typed): Written {
  const shape = shapeOf(typed);
  if (shape.kind === 'optional' && value !== null && value !== undefined) {
    return writtenTree(value, within(typed, shape.of));
  }
  if (value === null || value === undefined) {
    // One JSON `null` for two values: the unit where the type is `Unit`, else an optional's none.
    return plain(shape.kind === 'none' ? UNIT : NONE);
  }
  if (typeof value === 'number' || typeof value === 'bigint') {
    return number(shape.kind === 'float' ? float(value) : String(value));
  }
  if (typeof value === 'string') {
    return crossedText(value, shape);
  }
  if (Array.isArray(value)) {
    return list(value, shape, typed);
  }
  return isFields(value) ? object(value, shape, typed) : plain(JSON.stringify(value));
}

/** `value`, decoded with exact whole numbers, as Ista writes a value of `typed`, in one line. */
export const writtenValue = (value: unknown, typed: Typed): string =>
  wordsOf(writtenTree(value, typed));

/** The value `json` holds as Ista writes a value of `typed`; the text itself where it is no JSON. */
export function written(json: JsonText, typed: Typed): string {
  const value = decoded(json);
  return value === undefined ? json : writtenValue(value, typed);
}
