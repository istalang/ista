/**
 * A value as Ista writes it (playground/README.md, Page rules), as a tree: what both readers of a
 * value build, the one of a JSON with its schema (values.ts) and the one of the statement record
 * (recorded.ts), so a struct, a variant or `none` is written by one rule wherever it came from.
 *
 * - **A tree, not a text:** a row of the debugger opens a struct field by field, and a line of a
 *   list writes the same value in one line (`wordsOf`).
 * - **What was left out is said,** by `…` after the parts shown.
 * - **`none` is the word for the absent,** an optional left empty, whatever carried it: a JSON
 *   `null`, a key left out, the record's `None`.
 */

/** A part of a value: a field by its name, an item by its place alone. */
export interface WrittenPart {
  readonly label?: string;
  readonly value: Written;
}

export type Written =
  /**
   * What is written whole: a number, a text, a name, words standing for a value. `short` is how
   * it reads as part of a name, where it can: a text without its quotes, a number.
   */
  | { readonly kind: 'plain'; readonly text: string; readonly short?: string }
  /** What has parts, between `open` and `close` after its `name`; `more` where some are left out. */
  | {
      readonly kind: 'parts';
      readonly name: string;
      readonly open: string;
      readonly close: string;
      readonly parts: readonly WrittenPart[];
      readonly more: boolean;
    };

const MORE = '…';

export const NONE = 'none';
export const UNIT = '()';

/** Words standing for a value, which name nothing. */
export const plain = (words: string): Written => ({ kind: 'plain', text: words });

/** A number in its digits. */
export const number = (digits: string): Written => ({ kind: 'plain', text: digits, short: digits });

const parts = (
  name: string,
  [open, close]: readonly [string, string],
  held: readonly WrittenPart[],
  more = false,
): Written => ({ kind: 'parts', name, open, close, parts: held, more });

const unlabelled = (values: readonly Written[]): WrittenPart[] =>
  values.map((value) => ({ value }));

/**
 * A struct: `Leave{employee: "sara", days: 3}`; one no declaration names (`name` empty) as its
 * literal is written, `struct{id: 2}`.
 */
export const struct = (name: string, fields: readonly WrittenPart[]): Written =>
  parts(name === '' ? 'struct' : name, ['{', '}'], fields);

/** Fields of no known type, a JSON object's: `{by: "omid"}`, which may be a struct's or a map's. */
export const untypedFields = (fields: readonly WrittenPart[]): Written =>
  parts('', ['{', '}'], fields);

/** A variant: its name alone, its one field by position, or its fields by name. */
export function variant(name: string, fields: readonly WrittenPart[]): Written {
  const [only] = fields;
  if (only === undefined) {
    return plain(name);
  }
  return parts(name, ['(', ')'], fields.length === 1 ? [{ value: only.value }] : fields);
}

/** An array, `more` where it has items past those given. */
export const array = (items: readonly Written[], more = false): Written =>
  parts('', ['[', ']'], unlabelled(items), more);

export const tuple = (items: readonly Written[]): Written =>
  parts('', ['(', ')'], unlabelled(items));

/** A map by its entries, each a key as written and its value; an empty one is `[:]`. */
export function map(entries: readonly (readonly [string, Written])[], more = false): Written {
  return entries.length === 0 && !more
    ? plain('[:]')
    : parts(
        '',
        ['[', ']'],
        entries.map(([label, value]) => ({ label, value })),
        more,
      );
}

/** A float with its point, so it never reads as an `Int`. */
export const float = (value: number | bigint): string =>
  typeof value === 'bigint' || Number.isInteger(value) ? `${value}.0` : String(value);

/** A text as its literal. */
export const text = (value: string): Written => ({
  kind: 'plain',
  text: JSON.stringify(value),
  short: value,
});

/** `written` in one line. */
export function wordsOf(written: Written): string {
  if (written.kind === 'plain') {
    return written.text;
  }
  const held = written.parts.map(({ label, value }) =>
    label === undefined ? wordsOf(value) : `${label}: ${wordsOf(value)}`,
  );
  const all = written.more ? [...held, MORE] : held;
  return `${written.name}${written.open}${all.join(', ')}${written.close}`;
}

/**
 * `written` in a few words, for a name beside others: a text bare, a number as it is, a struct
 * or a variant by the first of its parts that has such words; none for anything else.
 */
export function shortWords(written: Written): string | undefined {
  return written.kind === 'plain'
    ? written.short
    : written.parts.map(({ value }) => shortWords(value)).find((words) => words !== undefined);
}
