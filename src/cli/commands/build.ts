/**
 * `ista build [entry] --out <file> [--start <function>]… [--release] [--interface <file>
 * [--const <name>]…]`: compile the program `entry` names, a program of the package or a file's path
 * (compile-entry.ts), to one JavaScript ES module, which imports the runtime library as
 * `@istalang/ista/live` and default-exports the program a host starts (live/program.ts): the code compiled
 * from its Definition and the run tables it reads, so starting it compiles nothing. It runs in a
 * browser or Node, its ista code too, the contexts it calls kept in memory for the run.
 *
 * - `--start`, repeatable, keeps only the starts it names (§17.3): a key, or a function's name,
 *   which names its overloads; `main` is one only if named. Lowering then reaches only what they
 *   reach.
 * - `--release` builds for release (codegen/build/built-module.ts): no names, source locations or
 *   function keys, minified; its traces are empty (§12). A use of a function marked
 *   `@BlocksRelease` (`todo()`), packages included, is reported as an error and builds nothing.
 * - `--standalone` writes a module that imports no runtime library, holding it instead
 *   (codegen/build/built-module.ts), and that Node runs by itself, as an executable: run so, it
 *   runs `main` with the host modules the manifest lists for the program, which it loads from
 *   their files, so they stay where they are. Those of a linked package key their externs as that
 *   package sees them, which only `ista run` rekeys, so such a program builds no standalone; nor
 *   does one with no `main`, or whose `--start` options leave `main` out.
 * - `--interface` also writes the program's interface (program-interface.ts), of the module written
 *   beside it, from the same compilation; `--const`, repeatable, exports a top-level constant's
 *   value in it, by its qualified name or its name, every function it holds kept as a start, so a
 *   host's build of its wiring needs no `main`; with no `--start`, every start is kept besides.
 *
 * Nothing is written unless the code the build uses checks clean; `ista check` checks the rest. Diagnostics, warnings included, go to
 * the error stream as `check` renders them.
 * A host starts what it builds by key, so a build needs no `main`.
 * Exit codes: 0 when the module is written; 1 when the program has errors, has no start a `--start`
 * names or constant a `--const` names, a constant can't be exported, or a standalone build has no
 * `main`; 2 when the entry can't be read or a file can't
 * be written.
 */

import { chmodSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { builtModule, type Standalone } from '../../codegen/build/built-module.ts';
import { releaseModule } from '../../codegen/build/release-module.ts';
import type { BuildRequest } from '../../compiler/compile.ts';
import { programInterface } from '../../compiler/program-interface/program-interface.ts';
import { interfaceFormat } from '../../definition/formats/interface.ts';
import { rootCopy } from '../../foundation/language/names/package-paths.ts';
import type { ProjectFiles } from '../../project/project-files.ts';
import { toolchainFile } from '../../project/toolchain/toolchain-files.ts';
import {
  type CliEnvironment,
  type CommandDefinition,
  type ExitCode,
  exitCodes,
} from '../command.ts';
import {
  type CompiledEntry,
  type ConstantFuelOption,
  compiledEntry,
  withConstantFuel,
} from '../compile-entry.ts';
import { listedHostFiles } from '../hosts/program-hosts.ts';

interface BuildOptions extends ConstantFuelOption {
  readonly out: string;
  readonly start: readonly string[];
  readonly release?: true;
  readonly standalone?: true;
  readonly interface?: string;
  readonly const: readonly string[];
  readonly publicConsts?: true;
}

/** A repeatable option's names so far, with `name`. */
const collected = (name: string, names: readonly string[]): readonly string[] => [...names, name];

export const defineBuildCommand: CommandDefinition = (cli, { environment, exitWith }) => {
  withConstantFuel(
    cli
      .command('build')
      .description("compile a program's live and simple code to a JavaScript module")
      .argument('[entry]', "a program of the package (default: main), or a file's path")
      .requiredOption('--out <file>', 'the JavaScript module to write')
      .option(
        '--start <function>',
        'keep only this start, by key or name; repeatable (default: every start)',
        collected,
        [],
      )
      .option('--release', 'leave out names and source locations, and minify')
      .option('--standalone', 'hold the runtime library, and run main when Node runs the file')
      .option('--interface <file>', "also write the program's interface as JSON")
      .option(
        '--const <name>',
        "export this top-level constant's value in the interface; repeatable",
        collected,
        [],
      )
      .option(
        '--public-consts',
        'export every public top-level constant that can be, in the interface',
      ),
  ).action(async (entry: string | undefined, options: BuildOptions) => {
    exitWith(await build(entry, options, environment));
  });
};

/** Whether `options` export constants with no interface to hold them. */
function exportsNowhere(options: BuildOptions): boolean {
  const exports = options.const.length > 0 || options.publicConsts === true;
  return exports && options.interface === undefined;
}

/** What `options` ask described of the program, its constants among it; none without an interface. */
function describedBy(options: BuildOptions): BuildRequest['describe'] {
  const constants = { named: options.const, everyPublic: options.publicConsts === true };
  return options.interface === undefined ? undefined : { constants };
}

async function build(
  entry: string | undefined,
  options: BuildOptions,
  environment: CliEnvironment,
): Promise<ExitCode> {
  const starts = options.start.length === 0 ? undefined : options.start;
  if (exportsNowhere(options)) {
    environment.writeError(
      'ista: --const and --public-consts export constants into --interface, which is missing.\n',
    );
    return exitCodes.problems;
  }
  const sideRunner = await environment.sideRunner(options.constantFuel);
  const compiled = compiledEntry(environment, entry, sideRunner, {
    starts,
    describe: describedBy(options),
    release: options.release === true,
  });
  if ('exit' in compiled) {
    return compiled.exit;
  }
  const { definition, described } = compiled;
  const standalone =
    options.standalone === true
      ? standaloneOf(compiled, resolve(environment.cwd, options.out), environment.files)
      : undefined;
  if (standalone !== undefined && 'problem' in standalone) {
    environment.writeError(`ista: ${standalone.problem}\n`);
    return standalone.exit;
  }
  const text =
    options.release === true
      ? releaseModule(definition, standalone)
      : builtModule(definition, standalone);
  const module = (): ExitCode =>
    writtenFile(
      options.out,
      text,
      environment,
      standalone === undefined ? undefined : executableMode,
    );
  if (described === undefined || options.interface === undefined) {
    return module();
  }
  const outcome = programInterface(described, sideRunner);
  if (outcome.kind === 'problems') {
    for (const { location, message } of outcome.problems) {
      environment.writeError(`ista: ${location}: ${message}.\n`);
    }
    return exitCodes.problems;
  }
  const wrote = module();
  return wrote === exitCodes.clean
    ? writtenFile(options.interface, interfaceFormat.write(outcome.value), environment)
    : wrote;
}

/** The mode of a file anyone may run, and its owner write. */
const executableMode = 0o755;

/** Where the build leaves the runtime library's bundle, in the toolchain (tsdown.config.ts). */
const standaloneRuntime = 'dist/bundles/standalone.mjs';

/** Why a build can't be standalone, and the exit code it stops with. */
interface NotStandalone {
  readonly problem: string;
  readonly exit: ExitCode;
}

/**
 * What makes the build of `entry`'s program at `out`, the module's path, standalone: the runtime
 * library's bundle, the `main` it runs, which the build must keep, and its hosts' files among
 * `files`, each from the folder of `out`; or why it can't be one.
 */
function standaloneOf(
  entry: CompiledEntry,
  out: string,
  files: ProjectFiles,
): Standalone | NotStandalone {
  const { main, definition, path } = entry;
  if (main === undefined) {
    return {
      problem: `a standalone build runs 'main', and ${path} declares no 'live async fn main()' or 'main(args: Array<String>)'.`,
      exit: exitCodes.problems,
    };
  }
  const { purpose, starts } = definition;
  const kept = purpose.kind === 'program' && starts.some(({ key }) => key === purpose.main);
  if (!kept) {
    return {
      problem: "a standalone build runs 'main', which its --start options leave out: name it too.",
      exit: exitCodes.problems,
    };
  }
  const hosts = listedHostFiles(entry, files);
  const linked = hosts.find(({ copy }) => copy !== rootCopy);
  if (linked !== undefined) {
    return {
      problem: `a standalone build loads the hosts of its own package, and '${linked.host}' is a linked package's.`,
      exit: exitCodes.couldNotRun,
    };
  }
  try {
    return {
      runtime: readFileSync(toolchainFile(standaloneRuntime), 'utf8'),
      hosts: hosts.map(({ file }) => relative(dirname(out), file)),
      main,
    };
  } catch (error) {
    return {
      problem: `this toolchain has no ${standaloneRuntime}, which its build writes: ${String(error)}`,
      exit: exitCodes.couldNotRun,
    };
  }
}

/** Writes `text` to `file`, from the working folder, with `mode` where one is given; the exit code. */
function writtenFile(
  file: string,
  text: string,
  environment: CliEnvironment,
  mode?: number,
): ExitCode {
  const path = resolve(environment.cwd, file);
  try {
    writeFileSync(path, text);
    if (mode !== undefined) {
      // A file there already keeps its mode when written over.
      chmodSync(path, mode);
    }
  } catch (error) {
    environment.writeError(`ista: can't write ${path}: ${String(error)}\n`);
    return exitCodes.couldNotRun;
  }
  return exitCodes.clean;
}
