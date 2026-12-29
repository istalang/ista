/**
 * What a build's statement record is read by (docs/work/playground/contracts.md §4): the record
 * names a function, a variable, a statement and a type by their numbers in the build, and these
 * are what turns them into what a page shows (session/record/named.ts).
 *
 * - **Made with the build, kept by its session:** the record is read where it is kept, after its
 *   runner is gone, so the names can't be the runner's to give.
 * - A function's source is the trace's own (codegen/program-debug.ts `sourcesOf`), so a step and a
 *   trace name a function and place a line alike.
 */

import { type ProgramDebug, sourcesOf } from '../../codegen/program-debug.ts';
import { type FunctionDefinition, isToldByStatement } from '../../definition/tables/functions.ts';
import type { Definition } from '../../definition/tables/index.ts';

/** A type's name, and its parts' where it has parts: a struct's fields, an enum's variants. */
interface TypeNames {
  readonly name: string;
  readonly fields?: readonly string[];
  readonly variants?: readonly { readonly name: string; readonly fields: readonly string[] }[];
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

export function recordNamesOf(definition: Definition): RecordNames {
  return {
    sources: sourcesOf(definition),
    functionModules: definition.functions.map((entry) =>
      entry.kind === 'code' ? entry.module : undefined,
    ),
    soleCalls: definition.functions.map((entry) => soleCallOf(definition, entry)),
    modules: definition.modules.map(({ id }) => id),
    types: definition.types.map((type) => ({
      name: type.name,
      ...(type.kind === 'struct' ? { fields: type.fields.map(({ name }) => name) } : {}),
      ...(type.kind === 'enum'
        ? {
            variants: type.variants.map(({ name, fields }) => ({
              name,
              fields: fields.map((field) => field.name),
            })),
          }
        : {}),
    })),
  };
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
