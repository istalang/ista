/**
 * What the playground part finds of the library in a build's interface (design.md §5): the program's schema and the SQL
 * a database's catalog is asked with, each a public constant the build exported. The library is found by its own
 * externs' keys, so the part knows no path a program mounted it at.
 */

import type { Base } from '@istalang/ista/playground';
import type { Driver } from '../driver.ts';

type Manifest = Base['manifest'];

/** The SQL a database's catalog is asked with (sql/catalogs.ista `Catalog`), as far as the part asks. */
export interface CatalogSql {
  /** counted, keyed, name, optional, stamped, table, type; a row per column. */
  readonly columns: string;
}

/** A table a schema declares (schema/shapes.ista `TableShape`), as far as a page draws it. */
export interface TableDeclared {
  readonly name: string;
  readonly primaryKey: readonly string[];
  readonly columns: readonly {
    readonly name: string;
    readonly type: string;
    readonly optional: boolean;
    readonly references: { readonly table: string; readonly column: string } | undefined;
  }[];
}

const externsModule = '/running/externs.';

/** Whether the extern keyed `key` is the library's `execute`, which runs a statement. */
export const isExecute = (key: string) => key.includes(`${externsModule}execute(`);

/** Where the build mounts the library: the path its externs' keys begin with. */
function libraryOf({ externs }: Manifest): string | undefined {
  const key = externs.find((extern) => extern.key.includes(externsModule))?.key;
  return key?.slice(0, key.indexOf(externsModule));
}

/** The catalog SQL of `dialect` the build exports. */
export function catalogOf(manifest: Manifest, dialect: Driver['dialect']): CatalogSql | undefined {
  const library = libraryOf(manifest);
  const constant = manifest.constants[`${library}/sql/catalogs.${dialect.toLowerCase()}Catalog`];
  return constant?.value as CatalogSql | undefined;
}

interface SchemaValue {
  readonly tables: readonly {
    readonly shape: {
      readonly name: string;
      readonly primaryKey: readonly string[];
      readonly columns: readonly {
        readonly column: {
          readonly name: string;
          readonly optional: boolean;
          readonly type: { readonly _type: string };
        };
        readonly references: { readonly table: string; readonly column: string } | null;
      }[];
    };
  }[];
}

/** The tables of every `Schema` constant the program itself exports, each once, by name. */
export function tablesDeclared(manifest: Manifest): readonly TableDeclared[] {
  const library = libraryOf(manifest);
  const schemaType = `${library}/schema/table.Schema`;
  const declared = new Map<string, TableDeclared>();
  for (const [key, { type, value }] of Object.entries(manifest.constants)) {
    const isSchema = type.kind === 'named' && type.name === schemaType;
    // The library's own tables are no part of the program's schema.
    if (isSchema && !key.startsWith(`${library}/`)) {
      for (const { shape } of (value as unknown as SchemaValue).tables) {
        declared.set(shape.name, {
          name: shape.name,
          primaryKey: shape.primaryKey,
          columns: shape.columns.map(({ column, references }) => ({
            name: column.name,
            type: column.type._type,
            optional: column.optional,
            references: references ?? undefined,
          })),
        });
      }
    }
  }
  return [...declared.values()].toSorted((one, other) => one.name.localeCompare(other.name));
}
