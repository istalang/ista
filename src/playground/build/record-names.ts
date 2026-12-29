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
