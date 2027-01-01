/**
 * The tables the Database panel lists (database-panel.tsx), from what its host half published: the tables the program's
 * schema declares, each as the database holds it, or as declared while no migration has made it.
 *
 * - **The library's own tables are no part of what a program wrote,** in the rows as in the schema's diagram: where the
 *   program declares a schema, only its tables are listed. A program that exports none shows every table there is, as
 *   nothing tells whose each is. Rejected: knowing the library's tables by how their names begin, a second home for a
 *   rule its migrations hold.
 * - **A column is typed as the program declared it,** where it did: a database holds a `Time` as a whole number, and
 *   only the declaration says the number is a time.
 */

import type { TableDeclared } from './discovered.ts';
import type { ColumnShown, DatabaseState, TableShown } from './shown.ts';

export interface ColumnListed extends ColumnShown {
  /** Whether its cells are times, in milliseconds. */
  readonly timed: boolean;
  /** The table it points to, where the program declared it a reference. */
  readonly to: string | undefined;
}

/** What a column is, under its name: its type, then that it is of the key, may hold nothing, points elsewhere. */
export const kindWords = ({ type, keyed, optional, to }: ColumnListed): string =>
  [
    type,
    ...(keyed ? ['key'] : []),
    ...(optional ? ['optional'] : []),
    ...(to === undefined ? [] : [`to ${to}`]),
  ].join(', ');

/** The same in the width of a box of the schema's diagram: the key for its type, what may hold nothing marked. */
export const kindBrief = ({ type, keyed, optional, to }: ColumnListed): string =>
  [keyed ? 'key' : `${type}${optional ? '?' : ''}`, ...(to === undefined ? [] : ['ref'])].join(
    ', ',
  );

export interface TableListed extends Omit<TableShown, 'columns'> {
  readonly columns: readonly ColumnListed[];
  /** Whether the database has it; false for one declared that no migration made yet. */
  readonly made: boolean;
}

const TIME = 'Time';

/** The columns `table` declares, each with what the declaration says of it. */
export function declaredColumns({ columns, primaryKey }: TableDeclared): readonly ColumnListed[] {
  return columns.map(({ name, type, optional, references }) => ({
    name,
    type: type.toLowerCase(),
    optional,
    keyed: primaryKey.includes(name),
    timed: type === TIME,
    to: references?.table,
  }));
}

/** `table`'s columns in the database's order, each typed as `declared` says where it names it. */
function typedColumns(
  table: TableShown,
  declared: TableDeclared | undefined,
): readonly ColumnListed[] {
  const named = new Map(
    declared && declaredColumns(declared).map((column) => [column.name, column]),
  );
  return table.columns.map((column) => {
    const { type = column.type, timed = false, to } = named.get(column.name) ?? {};
    return { ...column, type, timed, to };
  });
}

export function tablesListed({
  tables,
  declared,
}: Pick<DatabaseState, 'tables' | 'declared'>): readonly TableListed[] {
  if (declared.length === 0) {
    return tables.map((table) => ({
      ...table,
      columns: typedColumns(table, undefined),
      made: true,
    }));
  }
  return declared.map((shape) => {
    const table = tables.find(({ name }) => name === shape.name);
    return table === undefined
      ? { name: shape.name, columns: declaredColumns(shape), total: 0, rows: [], made: false }
      : { ...table, columns: typedColumns(table, shape), made: true };
  });
}
