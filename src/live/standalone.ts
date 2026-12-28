/**
 * The module a standalone build is made of (`ista build --standalone`, codegen/build/
 * built-module.ts): the runtime library and this file bundled into one text (tsdown.config.ts),
 * which the build completes with the program. Such a build is one file that Node runs by itself,
 * wherever no `@istalang/ista` is installed for it to import: a global `ista`, or `npx`.
 *
 * - **The program is one name left free here,** `istaStandalone`, which the bundle keeps as it
 *   finds it and the build replaces by what it stands for. A bundle is text by the time a program
 *   exists, and a module's import of itself runs before any code that could hand it one, so the
 *   program is written into the text, not passed to it.
 * - **It still default-exports the program,** so a host imports a standalone build as any other.
 * - **Run directly, it runs `main`** as `ista run` does a live one, by the rules both share
 *   (runtime/host/boundary/host-modules.ts, main-run.ts): on the externs of the host modules its
 *   manifest lists, loaded from their files, with its logs and what ended it on the error stream,
 *   its outcome on the output, and the process's exit code `ista run`'s (cli/command.ts).
 */

import type { LiveEnd } from '../definition/run/live-ends.ts';
import type { ProgramMain } from '../definition/run/program-main.ts';
import type { EmbeddedTables } from '../definition/run/run-tables.ts';
import { failureMessage } from '../foundation/language/failure-messages.ts';
import { externsTogether, importedHostModule } from '../runtime/host/boundary/host-modules.ts';
import type { HostExterns } from '../runtime/host/boundary/host-natives.ts';
import { logLine } from '../runtime/host/boundary/log-lines.ts';
import {
  type MainEnd,
  mainArguments,
  mainEndWritten,
  unheardPanicText,
} from '../runtime/host/boundary/main-run.ts';
import { unlessRefused } from '../runtime/refusal.ts';
import type { CompiledProgram } from '../runtime/run/compiled/instantiation.ts';
import { type LiveProgram, program } from './program.ts';

/** What a standalone build is completed with (codegen/build/built-module.ts `Standalone`). */
declare const istaStandalone: {
  readonly tables: EmbeddedTables;
  readonly code: CompiledProgram;
  /** Each host module's file, from this module's. */
  readonly hosts: readonly string[];
  readonly main: ProgramMain;
};

// Read once: the build writes the whole program wherever the name stands.
const { tables, code: compiled, hosts, main } = istaStandalone;

const built: LiveProgram = program(tables, compiled);

// biome-ignore lint/style/noDefaultExport: a built module default-exports its program (program.ts).
export default built;

/** What a direct run writes, and the exit code it ends with. */
interface Ran {
  readonly out: string;
  readonly err: string;
  readonly code: number;
}

/** A run that found a problem (cli/command.ts `exitCodes.problems`), `message` saying which. */
const problem = (message: string): Ran => ({ out: '', err: `ista: ${message}\n`, code: 1 });

/** A run that couldn't start as built (cli/command.ts `exitCodes.couldNotRun`). */
const couldNotRun = (message: string): Ran => ({ ...problem(message), code: 2 });

/** The externs of the host modules at `files`, together; or the run that has none. */
async function externsOf(
  files: readonly string[],
): Promise<{ readonly externs: HostExterns } | Ran> {
  const loads = await Promise.all(
    files.map((file) => importedHostModule(new URL(file, import.meta.url).href, file)),
  );
  const loaded: { host: string; externs: HostExterns }[] = [];
  for (const [index, load] of loads.entries()) {
    if (load.kind === 'unfit') {
      return couldNotRun(load.problem);
    }
    loaded.push({ host: files[index] ?? '', externs: load.externs });
  }
  const together = externsTogether(loaded);
  if ('externs' in together) {
    return together;
  }
  const { host, other, key } = together.repeated;
  return problem(`'${host}' implements ${key}, which '${other}' does too.`);
}

/** How a live start's `end` reads as the end of `main` run as a command. */
function endOf(end: LiveEnd): MainEnd {
  switch (end.kind) {
    case 'finished':
      return { kind: 'finished', outcome: end.encoded?.text };
    case 'failed':
      return { kind: 'panicked', message: failureMessage(end.failure), trace: end.failure.trace };
    default:
      return { kind: 'stuck', at: [] };
  }
}

/** Runs `main` with `given`, the command line's arguments. */
async function ran(given: readonly string[]): Promise<Ran> {
  const taken = mainArguments(main, given, 'This program');
  if (typeof taken === 'string') {
    return problem(taken);
  }
  const loaded = await externsOf(hosts);
  if (!('externs' in loaded)) {
    return loaded;
  }
  const end = await built.start({ externs: loaded.externs, arguments: taken });
  const told = [
    ...end.logs.map((record) => `${logLine(record)}\n`),
    ...end.panics.map(({ instance, ...panic }) => unheardPanicText(instance, panic)),
  ];
  const { out, err, failed } = mainEndWritten(main, endOf(end), end.panics.length > 0);
  return { out, err: `${told.join('')}${err}`, code: failed ? 1 : 0 };
}

if (import.meta.main) {
  // Node's own, as only it runs a file directly: an import of it would reach every browser's build.
  const { process } = globalThis;
  const { out, err, code } = await unlessRefused(() => ran(process.argv.slice(2)), problem);
  process.stderr.write(err);
  process.stdout.write(out);
  process.exitCode = code;
}
