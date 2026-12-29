/**
 * The program a command runs or builds (§17.1, proposal 18): the one rooted at the entry module,
 * compiled once the code it uses checks clean, of every start, which needs a `live async fn main()` there, or
 * only those named (`ista build --start`), its interface described when asked
 * (`ista build --interface`). An entry is
 * named as a program of the package the toolchain runs in (its manifest's `programs`, `main` by
 * default), or as a file's path, `.ista` implied, whose package is the nearest manifest above it.
 * Diagnostics, warnings included, go to the error stream as `check` renders them; what stopped it is
 * an exit code.
 *
 * A program's constants' calls run as it is checked (§5.1), on the runner of what a build runs as it
 * compiles (definition/run/side-programs.ts), which each command takes from its environment (command.ts `sideRunner`).
 */

import { dirname, relative, resolve } from 'node:path';
import { type Command, InvalidArgumentError } from 'commander';
import {
  type BuildRequest,
  clashWords,
  compileProgram,
  type DescribedBuild,
  diagnose,
} from '../compiler/compile.ts';
import { type ModuleId, moduleIdOf } from '../compiler/program/module-ids.ts';
import type { Program } from '../compiler/program/program.ts';
import type { ProgramMain } from '../definition/run/program-main.ts';
import { defaultSideFuel, type SideProgramRunner } from '../definition/run/side-programs.ts';
import type { Definition } from '../definition/tables/index.ts';
import { packageRoot } from '../foundation/language/names/path-segments.ts';
import { isProgramName, type PackageProgram } from '../packages/manifest.ts';
import { fileOfModule, type ProjectPlace } from '../project/file-loader.ts';
import { packageRootOf } from '../project/package-root.ts';
import { readManifest } from '../project/packages/manifests.ts';
import { noPackages } from '../project/packages/package-layout.ts';
import { loadProject } from '../project/project.ts';
import { type CliEnvironment, type ExitCode, exitCodes } from './command.ts';
import { reportDiagnostics, reportUnloadable } from './report.ts';

/** The program `ista run` and `ista build` take when none is named. */
const defaultProgram = 'main';

/**
 * The program `name`, as `programs` (a manifest's) gives it: `main` is `/pkg/main` unless the
 * manifest names it, so a package with no manifest still runs its `main`.
 */
function programNamed(
  programs: ReadonlyMap<string, PackageProgram>,
  name: string,
): PackageProgram | undefined {
  const implied = name === defaultProgram ? { main: `${packageRoot}/main`, hosts: [] } : undefined;
  return programs.get(name) ?? implied;
}

/** A command's exit code for why it has nothing to compile. */
export interface Stopped {
  readonly exit: ExitCode;
}

/**
 * The Definition of the program `entry` names (the default program when it names none), built as
 * `build` asks; or the exit code for why there is none.
 */
export function compiledEntry(
  environment: CliEnvironment,
  entry: string | undefined,
  sideRunner: SideProgramRunner,
  build: BuildRequest = {},
): CompiledEntry | Stopped {
  const loaded = loadedEntry(environment, entry, sideRunner);
  if ('exit' in loaded) {
    return loaded;
  }
  const compilation = compileProgram(loaded.program, loaded.root, build);
  reportDiagnostics(compilation.diagnostics, environment.writeError);
  return compilation.kind === 'compiled'
    ? { ...compilation, ...loaded }
    : stoppedBy(environment, loaded.path, compilation);
}

/** The program an entry names, compiled. */
export interface CompiledEntry extends LoadedEntry {
  readonly definition: Definition;
  /** Its `main`, where it declares one. */
  readonly main: ProgramMain | undefined;
  readonly described?: DescribedBuild;
}

/** The program an entry names, loaded from its package. */
export interface LoadedEntry {
  readonly program: Program;
  /** Where its package's files are. */
  readonly place: ProjectPlace;
  /** The entry module's path, as messages name it. */
  readonly path: string;
  /**
   * The name its manifest gives it, if it was named so, and the hosts listed there: a program named
   * by its file's path lists none.
   */
  readonly listed: { readonly name: string; readonly hosts: readonly string[] } | undefined;
}

/**
 * The program rooted at the module `entry` names, its constants' calls run on `sideRunner`; or why it
 * has none.
 */
function loadedEntry(
  environment: CliEnvironment,
  entry: string | undefined,
  sideRunner: SideProgramRunner,
): (LoadedEntry & { readonly root: ModuleId }) | Stopped {
  const located = entryFileOf(environment, entry, sideRunner);
  if ('exit' in located) {
    return located;
  }
  const { program, place, named, unloadable } = loadProject(environment.cwd, [located.path], {
    files: environment.files,
    root: located.root,
    sideRunner,
  });
  const root = named[0]?.id;
  if (root === undefined) {
    reportUnloadable(unloadable, environment.writeError);
    return { exit: exitCodes.couldNotRun };
  }
  return { program, place, root, path: located.path, listed: located.listed };
}

/** Reports why `path`'s program wasn't compiled; the exit code it stops with. */
function stoppedBy(
  environment: CliEnvironment,
  path: string,
  compilation: Exclude<ReturnType<typeof compileProgram>, { readonly kind: 'compiled' }>,
): Stopped {
  switch (compilation.kind) {
    case 'failed':
      return { exit: exitCodes.problems };
    case 'unstartable':
      for (const { text, reasons } of compilation.names) {
        environment.writeError(`ista: ${path} has no function a host may start named '${text}'.\n`);
        for (const reason of reasons) {
          environment.writeError(`  ${reason}\n`);
        }
      }
      return { exit: exitCodes.problems };
    case 'clashingStarts':
      for (const clash of compilation.clashes) {
        environment.writeError(`ista: ${path} has ${clashWords(clash)}\n`);
      }
      return { exit: exitCodes.problems };
    case 'unconstant':
      for (const name of compilation.names) {
        environment.writeError(`ista: ${path} has no top-level constant named '${name}'.\n`);
      }
      return { exit: exitCodes.problems };
    default:
      return compilation satisfies never;
  }
}

/** The file an entry names, as a path from the working directory, its package's root, and what its manifest lists it as. */
export type EntryFile = Pick<LoadedEntry, 'path' | 'listed'> & { readonly root: string };

/** Where an entry's file is; or why it names none: its manifest doesn't read, or lists no such program. */
export type EntryLocation =
  | ({ readonly kind: 'located' } & EntryFile)
  | { readonly kind: 'invalidManifest'; readonly program: Program }
  | { readonly kind: 'unnamed'; readonly message: string };

/**
 * The file `entry` names from `cwd`, among `files`; or why it names none, nothing reported: what
 * a command running once reports and stops at (`entryFileOf`), and one that goes on asks again
 * (`ista dev`).
 */
export function entryLocation(
  { cwd, files }: Pick<CliEnvironment, 'cwd' | 'files'>,
  entry: string | undefined,
  sideRunner: SideProgramRunner,
): EntryLocation {
  if (entry !== undefined && !isProgramName(entry)) {
    const path = entry.endsWith('.ista') ? entry : `${entry}.ista`;
    const root = packageRootOf(dirname(resolve(cwd, path)), files);
    return { kind: 'located', path, root, listed: undefined };
  }
  const root = packageRootOf(cwd, files);
  const read = readManifest(root, { files, sideRunner });
  if (read.kind === 'invalid') {
    return { kind: 'invalidManifest', program: read.program };
  }
  const programs = read.kind === 'read' ? read.value.programs : new Map<string, PackageProgram>();
  const name = entry ?? defaultProgram;
  const program = programNamed(programs, name);
  const id = program === undefined ? undefined : moduleIdOf(program.main);
  const file = id === undefined ? undefined : fileOfModule(id, { root, cwd, packages: noPackages });
  if (program === undefined || file === undefined) {
    const named = [...programs.keys()];
    const others = named.length === 0 ? '' : `; the package's are ${named.join(', ')}`;
    return { kind: 'unnamed', message: `no program is named '${name}'${others}.` };
  }
  const listed = { name, hosts: program.hosts };
  return { kind: 'located', path: relative(cwd, file), root, listed };
}

/** The file `entry` names (`entryLocation`); or the exit code for why it names none, reported. */
export function entryFileOf(
  environment: CliEnvironment,
  entry: string | undefined,
  sideRunner: SideProgramRunner,
): EntryFile | Stopped {
  const location = entryLocation(environment, entry, sideRunner);
  switch (location.kind) {
    case 'located':
      return location;
    case 'invalidManifest':
      reportDiagnostics(diagnose(location.program), environment.writeError);
      return { exit: exitCodes.problems };
    default:
      environment.writeError(`ista: ${location.message}\n`);
      return { exit: exitCodes.couldNotRun };
  }
}

/** What every command compiling a program takes of its constants' calls (§17.3). */
export interface ConstantFuelOption {
  readonly constantFuel?: number;
}

/** `command` taking `--constant-fuel`, the fuel each value the build computes may spend. */
export function withConstantFuel(command: Command): Command {
  return command.option(
    '--constant-fuel <units>',
    `the fuel each top-level constant's or annotation's value may spend (default: ${defaultSideFuel})`,
    fuelUnits,
  );
}

/** `--constant-fuel`'s units, a whole number; refused otherwise. */
function fuelUnits(text: string): number {
  const units = Number(text);
  if (!Number.isSafeInteger(units) || units < 0) {
    throw new InvalidArgumentError('a whole number of fuel units');
  }
  return units;
}
