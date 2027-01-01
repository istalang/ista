/**
 * What a build's statement record is read by (docs/arch/playground.md, The record): the record
 * names a function, a variable, a statement and a type by their numbers in the build, and these
 * are what turns them into what a page shows (session/record/named.ts).
 *
 * - **Made with the build, kept by its session:** the record is read where it is kept, after its
 *   runner is gone, so the names can't be the runner's to give.
 * - A function's source is the trace's own (codegen/debug/program-debug.ts `sourcesOf`), so a step
 *   and a trace name a function and place a line alike.
 * - **A struct's fields are shown as declared.** The Definition holds a row's fields in its own
 *   canonical order, where a declaration's order is the author's, so it is read from the program
 *   (compiler/program/declared-fields.ts). Rejected: the Definition carrying the declared order, a
 *   fact no run reads, in every build's format.
 * - **A type is named for a person here,** by its own name and whether it is a union, so nothing
 *   past the build reads a type's key for what it says.
 */

import { type ProgramDebug, sourcesOf } from '../../codegen/debug/program-debug.ts';
import {
  declaredFieldNames,
  inDeclaredOrder,
  variantName,
} from '../../compiler/program/declared-fields.ts';
import type { Program } from '../../compiler/program/program.ts';
import { declaredName, ownName } from '../../definition/keys/spelled-names.ts';
import { type FunctionDefinition, isToldByStatement } from '../../definition/tables/functions.ts';
import type { Definition } from '../../definition/tables/index.ts';

/** A row's fields: each one's name by its position in a value, and the positions as declared. */
export interface FieldNames {
  readonly fields: readonly string[];
  /** The positions in the order the declaration writes them; none where that is their own. */
  readonly declared?: readonly number[];
}

/** A variant's name and fields; `literal` is the one value of a union's literal member (§4.3). */
interface VariantNames extends FieldNames {
  readonly name: string;
  readonly literal?: boolean | string | bigint | number;
}

/** A type's name, and its parts' where it has parts: a struct's fields, an enum's variants. */
interface TypeNames extends Partial<FieldNames> {
  /** As the Definition names it: a declared type's module-qualified name with its arguments. */
  readonly name: string;
  /** As its author wrote it, `Leave`; none for a type no declaration names. */
  readonly own: string | undefined;
  readonly variants?: readonly VariantNames[];
  /** A union (§4.2, §4.3), each variant one member: which one is `none`, where one is. */
  readonly union?: { readonly none: number | undefined };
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
  /** By function: the instructions its statements begin at; none of one not told by statement. */
  readonly statements: readonly (readonly number[])[];
  /** By module: its id. */
  readonly modules: readonly string[];
  readonly types: readonly TypeNames[];
}

/** The names of what `definition` records, the fields of `program`'s types as it declares them. */
export function recordNamesOf(definition: Definition, program: Program): RecordNames {
  const written = declaredFieldNames(program);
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
    statements: definition.functions.map((entry) =>
      isToldByStatement(definition, entry)
        ? entry.instructions.flatMap(({ kind }, at) => (kind === 'statement' ? [at] : []))
        : [],
    ),
    modules: definition.modules.map(({ id }) => id),
    types: definition.types.map((type) => ({
      name: type.name,
      own: isDeclared(type.name) ? ownName(type.name) : undefined,
      ...(type.kind === 'struct' ? row(declaredName(type.name), type.fields) : {}),
      ...(type.kind === 'enum'
        ? {
            variants: type.variants.map(({ name, fields, literal }) => ({
              name,
              ...row(variantName(declaredName(type.name), name), fields),
              ...(literal === undefined ? {} : { literal }),
            })),
            ...(isDeclared(type.name) ? {} : { union: { none: type.none } }),
          }
        : {}),
    })),
  };
}

/** Whether a type entry's name is a declaration's: module-qualified, where any other is a table key. */
const isDeclared = (name: string): boolean => name.startsWith('/');

/**
 * The positions of `names` in the order `written` has them; none where nothing declares them, or
 * that is the order they stand in.
 */
function declaredPositions(
  names: readonly string[],
  written: readonly string[] | undefined,
): readonly number[] | undefined {
  const positions = names.map((_, position) => position);
  const ordered = inDeclaredOrder(positions, (position) => names[position] ?? '', written);
  return ordered.every((position, at) => position === at) ? undefined : ordered;
}

/** The function `entry`'s body calls, where that call is all its author wrote there (`soleCalls`). */
function soleCallOf(definition: Definition, entry: FunctionDefinition): number | undefined {
  if (!isToldByStatement(definition, entry)) {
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
