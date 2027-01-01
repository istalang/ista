/**
 * The module `ista build` writes: the runtime library's `program` over the tables its run reads, as
 * definition/run/run-tables.ts embeds them, and the program's code as a function of the module,
 * which the run instantiates (runtime/run/compiled/instantiation.ts). Both are code, not text:
 * parsed with the module, so a start runs no decoder of its own, and a page whose policy forbids
 * evaluating text runs it.
 *
 * - A debug build keeps the code's debug information (../debug/program-debug.ts), which traces
 *   read.
 * - A release build (§17.3) keeps none, and is minified: its traces are empty (§12). The minifier
 *   is swc, a native addon, so it is release-module.ts's alone and handed in here: a debug build
 *   is then made wherever JavaScript runs, a browser too, which loads no addon. Its
 *   tables are the debug build's, so both builds of a program are one program, of one hash. Its
 *   registers share JavaScript names where they never hold values at once (../registers/names.ts),
 *   as code compiled in process does: swc's mangling names variables but never merges them, and a
 *   large entry's hundreds of variables would take two-letter names that compress poorly. A debug
 *   build names each by its index, for its reader.
 * - A bare module (`bareModule`) is a debug build with no `program` around its tables and code,
 *   importing nothing: for a runner that brings the runtime library itself and loads the module
 *   from a text, where no bare name resolves (a playground's, src/playground/runner/).
 * - A standalone build of either imports no runtime library: it is the library's own text
 *   (live/standalone.ts, bundled), in which the name that file leaves free is replaced by the
 *   program. It begins with the line by which a system runs a file with Node, so the one file is
 *   an executable; a module's first line may be one.
 */

import { keyedTablesOf } from '../../definition/run/program-identity.ts';
import type { ProgramMain } from '../../definition/run/program-main.ts';
import { type EmbeddedTables, runTablesFormat } from '../../definition/run/run-tables.ts';
import type { Definition } from '../../definition/tables/index.ts';
import { unreachable } from '../../foundation/structures/unreachable.ts';
import type { CompiledCode } from '../debug/program-debug.ts';
import { emitProgram } from '../emit.ts';
import { literal } from '../literal.ts';

/**
 * The module of a debug build of `definition`, its code keeping its debug information and naming
 * each register by its index, as the IR does.
 */
export function builtModule(definition: Definition, standalone?: Standalone): string {
  const { body, debug } = emitProgram(definition, { naming: 'indexed' });
  const written = { debug: literal(debug), instantiate: instantiator(body) };
  return executable(moduleOf(definition, written, standalone), standalone);
}

/** What a bare module default-exports: the tables as embedded, and the program's code. */
export interface BareProgram<Code> {
  readonly tables: EmbeddedTables;
  readonly code: Code;
}

/**
 * A debug build of `definition` as a module importing nothing, default-exporting its tables and
 * code alone (`BareProgram`).
 */
export function bareModule(definition: Definition): string {
  const { body, debug } = emitProgram(definition, { naming: 'indexed' });
  const written = { debug: literal(debug), instantiate: instantiator(body) };
  return `export default ${bareProgram(definition, written)};\n`;
}

/**
 * The module of a release build of `definition`, its text made small by `minified`, which
 * release-module.ts gives.
 */
export function releaseModuleWith(
  minified: (module: string) => string,
  definition: Definition,
  standalone?: Standalone,
): string {
  const { body } = emitProgram(definition);
  const written = { instantiate: instantiator(body) };
  return executable(minified(moduleOf(definition, written, standalone)), standalone);
}

/** What makes a build standalone: what it is made of, and what it runs with. */
export interface Standalone {
  /** The runtime library's bundle, the program left free in it (live/standalone.ts). */
  readonly runtime: string;
  /** The files of the host modules its program lists, each from the module's own. */
  readonly hosts: readonly string[];
  /** The `main` it runs, which a standalone build keeps. */
  readonly main: ProgramMain;
}

/** `module` as the file written: an executable of Node's where it is `standalone`. */
function executable(module: string, standalone: Standalone | undefined): string {
  return standalone === undefined ? module : `#!/usr/bin/env node\n${module}`;
}

/** The name live/standalone.ts leaves free for its program. */
const standaloneName = 'istaStandalone';

/** `runtime` with the name it reads its program by, once, replaced by `program`, an expression. */
function completed(runtime: string, program: string): string {
  const around = runtime.split(standaloneName);
  return around.length === 2
    ? around.join(`(${program})`)
    : unreachable(`A standalone runtime reads ${standaloneName} once.`);
}

/** `body` as the function instantiating a program's entries over a run. */
function instantiator(body: string): string {
  return `function (rt) {\n${body}\n}`;
}

/** A program's code as its module writes it: each of its fields as an expression. */
type WrittenProgram = { readonly [Field in keyof CompiledCode<unknown>]: string };

function moduleOf(
  definition: Definition,
  written: WrittenProgram,
  standalone: Standalone | undefined,
): string {
  const { tables, code } = writtenParts(definition, written);
  if (standalone !== undefined) {
    const { hosts, main } = standalone;
    const rest = `hosts: ${literal(hosts)}, main: ${literal(main)}`;
    return completed(standalone.runtime, `{ tables: ${tables}, code: ${code}, ${rest} }`);
  }
  return `import { program } from "@istalang/ista/live";\n\nexport default program(${tables}, ${code});\n`;
}

/** `definition`'s embedded tables and its `written` code, each as an expression. */
function writtenParts(definition: Definition, written: WrittenProgram) {
  const fields = Object.entries(written).map(([field, expression]) => `${field}: ${expression}`);
  return { tables: literal(embeddedOf(definition)), code: `{ ${fields.join(', ')} }` };
}

/** `definition` and its `written` code as the expression of a `BareProgram`. */
function bareProgram(definition: Definition, written: WrittenProgram): string {
  const { tables, code } = writtenParts(definition, written);
  return `{ tables: ${tables}, code: ${code} }`;
}

/** What a built module embeds of `definition`. */
export function embeddedOf(definition: Definition): EmbeddedTables {
  const { name, version } = runTablesFormat;
  return { format: name, version, ...keyedTablesOf({ definition }) };
}
