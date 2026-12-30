/**
 * What the playground part's two halves say to each other: the state its host half publishes (database.ts), the one
 * command its panel sends (database-panel.tsx), and the words both say of a count and of a refusal. Apart from both, so
 * the panel's bundle holds no driver: a page loads it in a browser, under `ista dev` too.
 */

import type { Driver } from '../driver.ts';
import type { TableDeclared } from './discovered.ts';

/** How many rows a page of a table holds. */
export const pageSize = 25;

/** A cell as a page reads it: a whole number past what a number holds exactly is its digits. */
export type CellShown = null | boolean | number | string;

/** A table of the database, with its first page. */
export interface TableShown {
  readonly name: string;
  /** Its columns, those of its key first. */
  readonly columns: readonly ColumnShown[];
  readonly total: number;
  readonly rows: readonly (readonly CellShown[])[];
}

export interface ColumnShown {
  readonly name: string;
  readonly type: string;
  readonly keyed: boolean;
  readonly optional: boolean;
}

/** What the part publishes. */
export interface DatabaseState {
  readonly dialect: Driver['dialect'];
  /** The tables there are, by name. */
  readonly tables: readonly TableShown[];
  /** The tables the program's schema declares, there or not yet. */
  readonly declared: readonly TableDeclared[];
  /** Why the tables could not be read, where they could not. */
  readonly problem?: string;
}

/** What a panel asks: another page of a table's rows. */
export interface RowsAsked {
  readonly kind: 'rows';
  readonly table: string;
  /** The page, the first 0. */
  readonly page: number;
}

/** A page of a table's rows, and how many it holds in all now. */
export interface RowsPage {
  readonly rows: readonly (readonly CellShown[])[];
  readonly total: number;
}

/** `count` things, in words: `1 row`, `2 rows`. */
export const counted = (count: number, thing: string) =>
  `${count} ${thing}${count === 1 ? '' : 's'}`;

/** A statement's refusal as the library gives it (sql/errors.ista `DbError`), as far as it is worded. */
export interface Refusal {
  readonly _type: string;
  readonly message?: string;
  readonly kind?: string;
  readonly name?: string;
}

/** A refusal in words: its kind, and what the database said of it. */
export function refusalWords({ _type, message, kind, name }: Refusal): string {
  const more =
    message ?? [kind, name].filter((part) => part !== undefined && part !== '').join(' ');
  return more === '' ? _type : `${_type}: ${more}`;
}
