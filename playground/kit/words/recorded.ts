/**
 * A value as the statement record shows it (docs/arch/playground.md, The record), in the page's
 * words: the one place that reads the record's values, for a variable, a line's changes and a
 * context's first input alike. It reads them into the one written tree (written.ts).
 *
 * - **What the record left out is said, never guessed:** a text or a number past its size by how
 *   long it is, a part left out by `…`, a list by its parts shown and `…` where there are more.
 * - **A future is said by what it is of and how that stands,** in words whoever knows the run
 *   gives (`FutureWords`): a timer by when it is due, a call by whether it was answered.
 * - **A `Time` is written as a date,** to the minute, as a database's is (`stamp`): its literal,
 *   `Time{value: 1798538400000}`, tells a person nothing.
 * - **A library's own fields are not the person's:** a field named `_…` is left out, and a struct
 *   of none but those is written by its name alone, a `Runtime` so.
 */

import type { Awaited, RecordedField, RecordedValue } from '@istalang/ista/playground';
import { functionName } from '@istalang/ista/playground';
import { dayAndTime, stamp } from './times.ts';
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
  variant,
  type Written,
  type WrittenPart,
  wordsOf,
} from './written.ts';

/** What is awaited, in a name: an await's row and a sentence about one read alike. */
export type AwaitedWords = (of: Awaited) => string;

/** What is awaited, as its event alone says it: a call by its number, a context by its name. */
export const awaitedPlainly: AwaitedWords = ({ kind, call, instance }) => {
  if (kind === 'timer') {
    return 'timer';
  }
  if (call !== undefined) {
    return `call ${call}`;
  }
  return instance ?? (kind === 'job' ? 'a job' : 'something outside');
};

/** A future held in a variable, in words: what it is of, and how that stands. */
export type FutureWords = (of: Awaited | undefined) => string;

export const NO_ANSWER = 'no answer yet';

/** A timer's future: `timer, due Thu 31 Dec, 10:00`; `year` is the year that goes without saying. */
export const timerWords = (until: number | undefined, year?: number): string =>
  until === undefined ? 'timer' : `timer, due ${dayAndTime(until, year)}`;

/** A future as its record alone says it, nothing known of how what it is of stands. */
export const futurePlainly: FutureWords = (of) => {
  if (of === undefined) {
    return 'a future';
  }
  if (of.kind === 'timer') {
    return timerWords(of.until);
  }
  return of.instance === undefined ? NO_ANSWER : `context ${of.instance}, ${NO_ANSWER}`;
};

type Kinded = Extract<RecordedValue, { readonly kind: string }>;

const TIME = 'Time';
type Tree = (value: RecordedValue) => Written;

const isOwn = ({ name }: RecordedField): boolean => !name.startsWith('_');

const named = (fields: readonly RecordedField[], tree: Tree): WrittenPart[] =>
  fields.filter(isOwn).map(({ name, value }) => ({ label: name, value: tree(value) }));

/**
 * The time a `Time` holds: the std's struct of its milliseconds (time.ista), which a person reads
 * as a date. Told by its name and its one field, the record naming a type by its own name alone.
 */
function timeOf({ type, fields }: Kinded & { kind: 'struct' }): number | undefined {
  const [only, ...others] = fields;
  const held = only?.name === 'value' && others.length === 0 ? only.value : undefined;
  return type === TIME && typeof held === 'object' && held?.kind === 'int'
    ? Number(held.text)
    : undefined;
}

const kinds: {
  readonly [Kind in Kinded['kind']]: (
    value: Kinded & { kind: Kind },
    tree: Tree,
    futures: FutureWords,
  ) => Written;
} = {
  float: ({ special }) => plain(special),
  int: ({ text: digits }) => number(digits),
  decimal: ({ text: digits }) => number(digits),
  none: () => plain(NONE),
  cutInt: ({ negative, digits }) => plain(`${negative ? '-' : ''}… (${digits} digits)`),
  cutText: ({ start, length }) => ({
    kind: 'plain',
    text: `${JSON.stringify(start).slice(0, -1)}…" (${length})`,
    short: start,
  }),
  absent: () => plain('not set'),
  cut: () => plain('…'),
  array: ({ items, length }, tree) => array(items.map(tree), length > items.length),
  map: ({ entries, size }, tree) =>
    map(
      entries.map(([key, value]) => [wordsOf(tree(key)), tree(value)] as const),
      size > entries.length,
    ),
  tuple: ({ items }, tree) => tuple(items.map(tree)),
  struct: (value, tree) => {
    const { type, fields } = value;
    const time = timeOf(value);
    if (time !== undefined) {
      return plain(stamp(time));
    }
    const own = named(fields, tree);
    return own.length === 0 && fields.length > 0 ? plain(type) : struct(type, own);
  },
  variant: ({ variant: name, fields }, tree) => variant(name, named(fields, tree)),
  function: ({ name }) => plain(`fn ${functionName(name)}`),
  future: ({ of }, _tree, futures) => plain(futures(of)),
  // A shared struct is written as the struct it holds: its identity is no part of its literal.
  shared: ({ value }, tree) => tree(value),
  instance: ({ name }, tree) =>
    plain(`context ${typeof name === 'string' ? name : wordsOf(tree(name))}`),
  object: ({ type }) => plain(type ?? 'an object'),
};

/** `value` as the written tree; `futures` says what a future is of, and how that stands. */
export function recordedTree(value: RecordedValue, futures: FutureWords = futurePlainly): Written {
  const tree: Tree = (part) => recordedTree(part, futures);
  if (value === null) {
    return plain(UNIT);
  }
  if (typeof value === 'object') {
    return (kinds[value.kind] as (value: Kinded, tree: Tree, futures: FutureWords) => Written)(
      value,
      tree,
      futures,
    );
  }
  if (typeof value === 'string') {
    return text(value);
  }
  return typeof value === 'number' ? number(float(value)) : plain(String(value));
}

/** `value` as Ista writes it, in one line. */
export const recordedWords = (value: RecordedValue, futures?: FutureWords): string =>
  wordsOf(recordedTree(value, futures));
