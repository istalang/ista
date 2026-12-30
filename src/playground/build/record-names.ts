/**
 * What a build's statement record is read by (docs/arch/playground.md, The record): the record
 * names a function, a variable, a statement and a type by their numbers in the build, and these
 * are what turns them into what a page shows (session/record/named.ts).
 *
 * - **Made with the build, kept by its session:** the record is read where it is kept, after its
 *   runner is gone, so the names can't be the runner's to give.
 * - A function's source is the trace's own (codegen/program-debug.ts `sourcesOf`), so a step and a
 *   trace name a function and place a line alike.
 * - **A struct's fields are shown as declared.** The Definition holds a row's fields in its own
 *   canonical order, where a declaration's order is the author's, so it is read from the program's
 *   trees. Rejected: the Definition carrying the declared order, a fact no run reads, in every
 *   build's format.
 */

import { type ProgramDebug, sourcesOf } from '../../codegen/program-debug.ts';
import type { Program } from '../../compiler/program/program.ts';
import { writtenFieldGroups } from '../../compiler/syntax/declarations/field-defaults.ts';
import { type FunctionDefinition, isToldByStatement } from '../../definition/tables/functions.ts';
import type { Definition } from '../../definition/tables/index.ts';
import { qualifiedName } from '../../foundation/language/well-known/index.ts';

/** A row's fields: each one's name by its position in a value, and the positions as declared. */
export interface FieldNames {
  readonly fields: readonly string[];
  /** The positions in the order the declaration writes them; none where that is their own. */
  readonly declared?: readonly number[];
}

/** A type's name, and its parts' where it has parts: a struct's fields, an enum's variants. */
interface TypeNames extends Partial<FieldNames> {
  readonly name: string;
  readonly variants?: readonly ({ readonly name: string } & FieldNames)[];
}

export interface RecordNames {
  readonly sources: Omit<ProgramDebug, 'lines'>;
  /** By function: its module's number; none for one that is no code. */
  readonly functionModules: readonly (number | undefined)[];
  /**
   * By function: the function its body calls, where its body is one statement making that one
   * call the author wrote, and nothing else of theirs: what a block of one call runs, the short
   * form's (`once("id") work(x)`, spec §6.5) and the same in braces.
   */
  readonly soleCalls: readonly (number | undefined)[];
  /** By module: its id. */
  readonly modules: readonly string[];
  readonly types: readonly TypeNames[];
}

/** The names of what `definition` records, the fields of `program`'s types as it declares them. */
export function recordNamesOf(definition: Definition, program: Program): RecordNames {
  const written = writtenFieldsOf(program);
  const row = (owner: string, fields: readonly { readonly name: string }[]): FieldNames => {
    const names = fields.map(({ name }) => name);
    const declared = declaredPositions(names, written.get(owner));
    return { fields: names, ...(declared === undefined ? {} : { declared }) };
  };
  return {
    sources: sourcesOf(definition),
    functionModules: definition.functions.map((entry) =>
      entry.kind === 'code' ? entry.module : undefined,
    ),
    soleCalls: definition.functions.map((entry) => soleCallOf(definition, entry)),
    modules: definition.modules.map(({ id }) => id),
    types: definition.types.map((type) => ({
      name: type.name,
      ...(type.kind === 'struct' ? row(declaredName(type.name), type.fields) : {}),
      ...(type.kind === 'enum'
        ? {
            variants: type.variants.map(({ name, fields }) => ({
              name,
              ...row(qualifiedName({ module: declaredName(type.name), name }), fields),
            })),
          }
        : {}),
    })),
  };
}

/** A type entry's name without its type arguments: the name its declaration has. */
const typeArguments = /<.*$/su;
const declaredName = (entry: string): string => entry.replace(typeArguments, '');

/** Each struct's and each variant's field names as written, by its qualified name. */
function writtenFieldsOf(program: Program): ReadonlyMap<string, readonly string[]> {
  const written = new Map<string, readonly string[]>();
  for (const [module, { tree }] of program.modules) {
    for (const item of tree.root.items) {
      if (item.kind === 'StructDeclaration' || item.kind === 'SharedStructDeclaration') {
        const owner = qualifiedName({ module, name: item.name.text });
        written.set(
          owner,
          writtenFieldGroups(item).flatMap(({ fields }) => fieldNames(fields)),
        );
      } else if (item.kind === 'EnumDeclaration') {
        const owner = qualifiedName({ module, name: item.name.text });
        for (const { name, fields } of writtenFieldGroups(item)) {
          written.set(qualifiedName({ module: owner, name }), fieldNames(fields));
        }
      }
    }
  }
  return written;
}

const fieldNames = (fields: readonly { readonly name: { readonly text: string } }[]) =>
  fields.map(({ name }) => name.text);

/**
 * The positions of `names` in the order `written` has them, one it lacks after the rest; none
 * where nothing declares them, or that is the order they stand in.
 */
function declaredPositions(
  names: readonly string[],
  written: readonly string[] | undefined,
): readonly number[] | undefined {
  if (written === undefined) {
    return undefined;
  }
  const rank = (name: string): number => {
    const at = written.indexOf(name);
    return at < 0 ? written.length : at;
  };
  const positions = names.map((_, position) => position);
  const declared = positions.toSorted(
    (first, second) => rank(names[first] ?? '') - rank(names[second] ?? ''),
  );
  return declared.every((position, at) => position === at) ? undefined : declared;
}

/** The function `entry`'s body calls, where that call is all its author wrote there (`soleCalls`). */
function soleCallOf(definition: Definition, entry: FunctionDefinition): number | undefined {
  if (!isToldByStatement(entry)) {
    return undefined;
  }
  const statements = entry.instructions.filter(({ kind }) => kind === 'statement');
  const [call, ...others] = entry.instructions.filter(
    (each) => each.kind === 'call' && each.written === true,
  );
  if (statements.length !== 1 || others.length > 0 || call?.kind !== 'call') {
    return undefined;
  }
  const { callee } = call;
  if (callee.kind === 'entry') {
    return callee.function;
  }
  return callee.kind === 'instance'
    ? definition.dictionaries[callee.dictionary]?.function
    : undefined;
}
