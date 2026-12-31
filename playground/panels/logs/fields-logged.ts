/**
 * A line's fields in the page's words: `to="omid"   total=84.8`.
 *
 * - **The JSON is what was logged,** and all that is written: a type may write its JSON its own
 *   way (`toJson`), a card masked, a field renamed or left out, so the value a `log.info(…)` was
 *   given is not what it logged.
 * - **The record only says what a text of that JSON is:** a `Decimal` and a time cross as texts,
 *   like any other. Where the record holds, at the same place by name and index, a `Decimal` or a
 *   time whose own JSON is the text there, it is written as Variables writes one.
 * - Rejected: the fields written from the record, which showed and searched what a `toJson` hid.
 * - A text inside a variant stays a text: a variant's JSON names its fields beside its tag, and
 *   the line says less so, never something else.
 */

import {
  type JsonText,
  type RecordedField,
  type RecordedValue,
  untyped,
  variantTagKey,
} from '@istalang/ista/playground';
import { recordedTree } from '../../kit/words/recorded.ts';
import { decoded, writtenValue } from '../../kit/words/values.ts';
import { array, plain, untypedFields, type Written, wordsOf } from '../../kit/words/written.ts';

type Fields = Readonly<Record<string, unknown>>;
type Held = RecordedValue | undefined;

const isFields = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** What `held` is, a shared struct being the struct it holds. */
const kinded = (held: Held) => {
  const inner = typeof held === 'object' && held?.kind === 'shared' ? held.value : held;
  return typeof inner === 'object' && inner !== null ? inner : undefined;
};

/** Whether `words` is the JSON of `held`, a `Decimal` or a time: it crossed as what it is. */
function isJsonOf(words: string, held: Held): boolean {
  const value = kinded(held);
  return (
    (value?.kind === 'decimal' && value.text === words) ||
    (value?.kind === 'time' && Date.parse(words) === value.at)
  );
}

/** The parts the record holds of a struct's or a map's, by their names. */
function namedIn(held: Held): readonly RecordedField[] {
  const value = kinded(held);
  if (value?.kind === 'struct') {
    return value.fields;
  }
  return value?.kind === 'map'
    ? value.entries.flatMap(([key, part]) =>
        typeof key === 'string' ? [{ name: key, value: part }] : [],
      )
    : [];
}

const itemsIn = (held: Held): readonly RecordedValue[] => {
  const value = kinded(held);
  return value?.kind === 'array' || value?.kind === 'tuple' ? value.items : [];
};

const named = (fields: Fields, held: readonly RecordedField[]) =>
  Object.entries(fields).map(([name, value]) => ({
    label: name,
    value: logged(value, held.find((field) => field.name === name)?.value),
  }));

/** `value` of a line's JSON as written, `held` what the record has at its place. */
function logged(value: unknown, held: Held): Written {
  if (typeof value === 'string' && held !== undefined && isJsonOf(value, held)) {
    return recordedTree(held);
  }
  if (Array.isArray(value)) {
    const items = itemsIn(held);
    return array(value.map((item, at) => logged(item, items[at])));
  }
  return isFields(value) && !(variantTagKey in value)
    ? untypedFields(named(value, namedIn(held)))
    : plain(writtenValue(value, untyped));
}

/** The fields of the JSON `fields`, each written; `recorded` what the record holds of them. */
export function fieldsWords(
  fields: JsonText,
  recorded: readonly RecordedField[] | undefined,
): string {
  const given = decoded(fields);
  return isFields(given)
    ? named(given, recorded ?? [])
        .map(({ label, value }) => `${label}=${wordsOf(value)}`)
        .join('   ')
    : '';
}
