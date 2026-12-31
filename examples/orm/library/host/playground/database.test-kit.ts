/**
 * What the playground part's tests share: an interface as a build of an ORM program gives it, as far as the part reads
 * it (discovered.ts), and the part connected to a recording base, its externs called as that base binds them.
 */

import type { Base, PlaygroundPart } from '@istalang/ista/playground';
import { type RecordingBase, recordingBase } from '@istalang/ista/playground/testing';
import type { Driver } from '../driver.ts';
import { playgroundDatabase } from './database.ts';

/** The panels' pages as each host file names them. */
const panels = {
  list: '../playground/databases-panel.tsx',
  database: '../playground/database-panel.tsx',
};

/** The part over `driver`, as a host file that has its driver makes it. */
export const partOver = (driver: Driver) => playgroundDatabase({ opened: () => driver, panels });

type Externs = Parameters<RecordingBase['externs']>[0];

/** The extern of `externs` the library names `name`, called as a test calls one. */
export const externNamed =
  (externs: Externs) =>
  (name: string): ((...given: unknown[]) => unknown) =>
    Object.entries(externs).find(([key]) => key.includes(`.${name}(`))?.[1] as unknown as (
      ...given: unknown[]
    ) => unknown;

/**
 * A part connected to a recording base of `manifest`, and its externs by name as that base binds them: heard by
 * the part. With `mount`, keyed as a program holding the library there keys them.
 */
export function connectedTo(
  { externs, playground }: { readonly externs: Externs; readonly playground: PlaygroundPart },
  options: Parameters<typeof recordingBase>[0] & { readonly mount?: string },
) {
  const recording = recordingBase(options);
  playground.connect?.(recording.base);
  return { recording, extern: externNamed(recording.externs(externs, options.mount)) };
}

type Manifest = Base['manifest'];

/** The library as a program mounts it. */
const library = '/lib/orm';

/** The columns of every table, in the order sql/catalogs.ista names them, as SQLite answers. */
const columns =
  'select 0, c.pk, c.name, c."notnull" = 0 and c.pk = 0, 0, m.name, lower(c.type) from sqlite_schema m join pragma_table_info(m.name) c where m.type = \'table\' order by m.name, c.name';

const typed = (name: string) => ({ type: { kind: 'named', name, arguments: [] }, schema: {} });

const column = (
  name: string,
  type: string,
  references: { table: string; column: string } | null = null,
) => ({
  column: { name, optional: false, type: { _type: type } },
  default: null,
  generated: false,
  references,
});

/** A schema of two tables, `notes` referring to `authors`, and the library's own, which no program declares. */
const constants = {
  [`${library}/sql/catalogs.sqliteCatalog`]: {
    ...typed(`${library}/sql/catalogs.Catalog`),
    value: { columns },
  },
  '/pkg/schema.schema': {
    ...typed(`${library}/schema/table.Schema`),
    value: {
      tables: [
        {
          shape: {
            name: 'notes',
            primaryKey: ['id'],
            columns: [
              column('author', 'Integer', { table: 'authors', column: 'id' }),
              column('id', 'Integer'),
              column('text', 'Text'),
            ],
          },
        },
        {
          shape: { name: 'authors', primaryKey: ['id'], columns: [column('id', 'Integer')] },
        },
      ],
    },
  },
  [`${library}/running/done.librarySchema`]: {
    ...typed(`${library}/schema/table.Schema`),
    value: {
      tables: [{ shape: { name: '_orm_done', primaryKey: ['key'], columns: [] } }],
    },
  },
};

/** The interface of a program on the library; with `catalog: false`, of a build that exports no catalog. */
export function manifestOf({ catalog = true } = {}): Manifest {
  const kept = Object.entries(constants).filter(([key]) => catalog || !key.includes('/catalogs.'));
  return {
    program: 'test',
    packages: {},
    types: { read: {}, write: {} },
    starts: [],
    externs: [{ key: `${library}/running/externs.connect(String)` }],
    constants: Object.fromEntries(kept),
    annotations: {},
    // The part reads keys, types and values alone: the rest of an interface is none of a test's.
  } as unknown as Manifest;
}
