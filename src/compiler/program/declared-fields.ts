/**
 * The order a struct's and a variant's fields are declared in (§5.2), for what shows a value to
 * its author: a struct lays its fields out by name, in a Definition and in the checker's types
 * alike, so the trees alone hold the order they were written in. One reading of it, which the
 * interface's schemas and a playground's record both show fields by.
 */

import { qualifiedName } from '../../foundation/language/well-known/index.ts';
import { memo } from '../../foundation/structures/memo/index.ts';
import { writtenFieldGroups } from '../syntax/declarations/field-defaults.ts';
import type { Program, ProgramModule } from './program.ts';

type TopLevel = ProgramModule['tree']['root']['items'][number];

const declared = new WeakMap<Program, ReadonlyMap<string, readonly string[]>>();

/**
 * Each struct's field names as written, by its module-qualified name (`/pkg/main.Leave`), and
 * each variant's by its enum's and its own (`/pkg/main.Shape.Box`).
 */
export function declaredFieldNames(program: Program): ReadonlyMap<string, readonly string[]> {
  return memo(
    declared,
    program,
    () =>
      new Map(
        [...program.modules].flatMap(([module, { tree }]) =>
          tree.root.items.flatMap((item) => fieldsWritten(module, item)),
        ),
      ),
  );
}

/** What `item` of `module` declares fields under, each name with its fields as written. */
function fieldsWritten(module: string, item: TopLevel): (readonly [string, readonly string[]])[] {
  if (item.kind === 'StructDeclaration' || item.kind === 'SharedStructDeclaration') {
    const [row] = writtenFieldGroups(item);
    return [[qualifiedName({ module, name: item.name.text }), namesOf(row?.fields ?? [])]];
  }
  if (item.kind !== 'EnumDeclaration') {
    return [];
  }
  const owner = qualifiedName({ module, name: item.name.text });
  return writtenFieldGroups(item).map(
    ({ name, fields }) => [variantName(owner, name), namesOf(fields)] as const,
  );
}

/** The name a variant's fields are held by: its enum's qualified name, then its own. */
export const variantName = (owner: string, variant: string): string => `${owner}.${variant}`;

const namesOf = (fields: readonly { readonly name: { readonly text: string } }[]) =>
  fields.map(({ name }) => name.text);

/**
 * `named` in the order `written` has their names, one it lacks after the rest; `named` as they
 * are where nothing declares them.
 */
export function inDeclaredOrder<Named>(
  named: readonly Named[],
  nameOf: (each: Named) => string,
  written: readonly string[] | undefined,
): readonly Named[] {
  if (written === undefined) {
    return named;
  }
  const rank = (each: Named): number => {
    const at = written.indexOf(nameOf(each));
    return at < 0 ? written.length : at;
  };
  return named.toSorted((one, other) => rank(one) - rank(other));
}
