/**
 * A value as the statement record shows it (docs/work/playground/contracts.md §4), written as
 * Ista writes one: the one place that reads the record's values, for a variable, a line's changes
 * and a context's first input alike.
 *
 * - **What the record left out is said, never guessed:** a text or a number past its size by how
 *   long it is, a part left out by `…`, a list by its parts shown and `…` where there are more.
 * - **A future is said by what it is of,** in the words a wait on the same thing gets
 *   (`Awaited`): whoever knows more of the run (a call's name) gives its own words for it.
 */

import type { Awaited, RecordedField, RecordedValue } from '@istalang/ista/playground';
import { functionName } from './function-name.ts';
import { float } from './values.ts';

/** What is awaited, in words. */
export type AwaitedWords = (of: Awaited) => string;

/** What is awaited, as its event alone says it: a call by its number, a context by its name. */
export const awaitedPlainly: AwaitedWords = ({ kind, call, instance }) => {
  if (kind === 'timer') {
    return 'a timer';
  }
  if (call !== undefined) {
    return `call ${call}`;
  }
  if (instance !== undefined) {
    return `context ${instance}`;
  }
  return kind === 'job' ? 'a job' : 'something outside';
};

const MORE = '…';

type Kinded = Extract<RecordedValue, { readonly kind: string }>;
type Words = (value: RecordedValue) => string;

const named = (fields: readonly RecordedField[], words: Words): string =>
  fields.map(({ name, value }) => `${name}: ${words(value)}`).join(', ');

/** Parts in brackets, with `…` where the record shows fewer than there are. */
const listed = (parts: readonly string[], whole: number): string =>
  `[${[...parts, ...(whole > parts.length ? [MORE] : [])].join(', ')}]`;

const kinds: {
  readonly [Kind in Kinded['kind']]: (
    value: Kinded & { kind: Kind },
    words: Words,
    awaited: AwaitedWords,
  ) => string;
} = {
  float: ({ special }) => special,
  int: ({ text }) => text,
  cutInt: ({ negative, digits }) => `${negative ? '-' : ''}${MORE} (${digits} digits)`,
  cutText: ({ start, length }) => `${JSON.stringify(start).slice(0, -1)}${MORE}" (${length})`,
  absent: () => 'not set',
  cut: () => MORE,
  array: ({ items, length }, words) => listed(items.map(words), length),
  map: ({ entries, size }, words) =>
    size === 0
      ? '[:]'
      : listed(
          entries.map(([key, value]) => `${words(key)}: ${words(value)}`),
          size,
        ),
  tuple: ({ items }, words) => `(${items.map(words).join(', ')})`,
  struct: ({ type, fields }, words) => `${functionName(type)}{${named(fields, words)}}`,
  variant: ({ variant, fields }, words) => {
    const [only] = fields;
    if (only === undefined) {
      return variant;
    }
    return `${variant}(${fields.length === 1 ? words(only.value) : named(fields, words)})`;
  },
  function: ({ name }) => `fn ${functionName(name)}`,
  future: ({ of }, _words, awaited) => (of === undefined ? 'a future' : `future of ${awaited(of)}`),
  shared: ({ value }, words) => `shared ${words(value)}`,
  instance: ({ name }, words) => `context ${typeof name === 'string' ? name : words(name)}`,
  object: ({ type }) => (type === undefined ? 'an object' : functionName(type)),
};

/** `value` as Ista writes it; `awaited` says what a future is of. */
export function recordedWords(
  value: RecordedValue,
  awaited: AwaitedWords = awaitedPlainly,
): string {
  const words: Words = (part) => recordedWords(part, awaited);
  if (value === null) {
    return '()';
  }
  if (typeof value === 'object') {
    return (kinds[value.kind] as (value: Kinded, words: Words, awaited: AwaitedWords) => string)(
      value,
      words,
      awaited,
    );
  }
  return typeof value === 'number' ? float(value) : JSON.stringify(value);
}
