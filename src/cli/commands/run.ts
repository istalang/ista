/**
 * `ista run [entry] [-- <argument>…]`: compile the program `entry` names, a program of the package or a file's path
 * (compile-entry.ts), and run its `live async fn main()` (§17.1) as a live run, printing its outcome as JSON. Its ista work runs in the contexts its
 * runtimes open over the host's store (§17.3): `--store <dir>` keeps the Definition and every commit
 * in a directory, so running a program again on it resumes the contexts it left, and memory keeps
 * them otherwise. The program's externs are implemented by the JavaScript modules its manifest
 * lists for it (program-hosts.ts), or by the one `--host <module>` names in their place, whose
 * promises resolve the live futures `main` waits on. They are loaded once the program compiled, so
 * a program with errors runs none of them. What follows `--` is given to `main` as it is written, a
 * `main(args: Array<String>)`; giving any to one that takes none is an error.
 *
 * `main` runs on real time, its timers and its contexts' on the system clock, until it ends: its
 * outcome is printed, its panic, with a context's that reached it, reported, and a `main` that
 * waits on nothing that can wake it reported so, with where the store's instances wait. An
 * instance its contexts spawned that panics, heard by no call, is reported as it panics and fails
 * the run. Nothing runs unless the code it uses checks
 * clean. Diagnostics, warnings included, go to the error stream as `check` renders them, and so
 * does each log record `main` and its contexts committed, as a line of JSON (§17.3), so the output
 * holds only the outcome.
 * Exit codes: 0 when `main` finishes; 1 when the program has errors, declares no `main`, takes no
 * arguments and is given some, has two hosts implementing one extern, panics,
 * the runtime refuses it, an instance panics unheard, or `main` waits on nothing that can wake it; 2 when the entry can't be
 * read or a host module can't implement externs.
 */

import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import type { Command } from 'commander';
import { encodeDefinition } from '../../definition/definition.ts';
import type { ProgramMain } from '../../definition/run/program-main.ts';
import type { Definition } from '../../definition/tables/index.ts';
import { realTime } from '../../runtime/clock.ts';
import type { HostReports } from '../../runtime/host/binding/index.ts';
import type { HostExterns } from '../../runtime/host/boundary/host-natives.ts';
import { logLine } from '../../runtime/host/boundary/log-lines.ts';
import {
  type MainEnd,
  mainArguments,
  mainEndWritten,
  unheardPanicText,
} from '../../runtime/host/boundary/main-run.ts';
import type { DeployedProgram } from '../../runtime/host/entries/programs.ts';
import type { Runtime } from '../../runtime/host/index.ts';
import type { Advanced } from '../../runtime/instance-state.ts';
import { freshSeed } from '../../runtime/random-draws.ts';
import { unlessRefused } from '../../runtime/refusal.ts';
import { type InstanceStore, memoryStore } from '../../runtime/store.ts';
import {
  type CliEnvironment,
  type CommandDefinition,
  type ExitCode,
  exitCodes,
} from '../command.ts';
import { type ConstantFuelOption, compiledEntry, withConstantFuel } from '../compile-entry.ts';
import { directoryStore } from '../directory-store.ts';
import { hostExternsOf } from '../hosts/program-hosts.ts';

interface RunOptions extends ConstantFuelOption {
  readonly store?: string;
  readonly host?: string;
}

export const defineRunCommand: CommandDefinition = (
  cli,
  { environment, exitWith, afterDashes },
) => {
  withConstantFuel(
    cli
      .command('run')
      .description("run a program's live async fn main() and print its outcome")
      .argument('[entry]', "a program of the package (default: main), or a file's path")
      .option('--store <dir>', 'keep the Definition and every commit in this directory')
      .option(
        '--host <module>',
        "implement the program's externs by this module, in place of the hosts package.ista lists",
      )
      .argument('[arguments...]', "after --, main's arguments"),
  ).action(
    async (
      entry: string | undefined,
      _: readonly string[],
      options: RunOptions,
      command: Command,
    ) => {
      const named = command.args.length - afterDashes.length;
      if (named > 1) {
        command.error("error: too many arguments: write the program's after '--'");
      }
      // With none before the `--`, commander reads the first after it as the entry.
      const asked = { entry: named === 0 ? undefined : entry, given: afterDashes };
      exitWith(await run(asked, options, environment));
    },
  );
};

async function run(
  asked: Asked,
  options: RunOptions,
  environment: CliEnvironment,
): Promise<ExitCode> {
  const compiled = compiledEntry(
    environment,
    asked.entry,
    await environment.sideRunner(options.constantFuel),
  );
  if ('exit' in compiled) {
    return compiled.exit;
  }
  const { path, main, definition } = compiled;
  if (main === undefined) {
    environment.writeError(
      `ista: ${path} declares no 'live async fn main()' or 'main(args: Array<String>)'.\n`,
    );
    return exitCodes.problems;
  }
  const given = mainArguments(main, asked.given, path);
  if (typeof given === 'string') {
    environment.writeError(`ista: ${given}\n`);
    return exitCodes.problems;
  }
  const hosts = await hostExternsOf(compiled, options.host, environment);
  if ('exit' in hosts) {
    return hosts.exit;
  }
  const store =
    options.store === undefined
      ? memoryStore()
      : directoryStore(resolve(environment.cwd, options.store));
  const reports = errorStreamReports(environment);
  const [{ createRuntime }, { stdNatives }] = await Promise.all([
    import('../../runtime/host/index.ts'),
    import('../../stdlib/natives.ts'),
  ]);
  const runtime = createRuntime({
    natives: stdNatives,
    store,
    clock: realTime,
    seed: freshSeed(),
    reports,
  });
  const session = { runtime, store, reports, environment, main, externs: hosts.externs };
  return start(session, definition, given, options);
}

/** What the command line names to run: a program or a file, and the arguments given to it. */
interface Asked {
  readonly entry: string | undefined;
  readonly given: readonly string[];
}

/** What a run runs `main` with: its runtime over `store`, what its contexts report, where it writes. */
interface Session {
  readonly runtime: Runtime;
  /** The externs its hosts implement, which the run binds the program's to. */
  readonly externs: HostExterns;
  readonly store: InstanceStore;
  readonly reports: RunReports;
  readonly environment: CliEnvironment;
  readonly main: ProgramMain;
}

/** What the run's contexts report, and whether an instance among them panicked unheard. */
interface RunReports extends HostReports {
  readonly failed: () => boolean;
}

/**
 * Reports written to the error stream: each log record as a line of JSON, and each instance that
 * panicked with no call hearing it, which fails the run, as a spawned one does (§17.1).
 */
function errorStreamReports(environment: CliEnvironment): RunReports {
  let failed = false;
  return {
    logs: (records) => {
      for (const record of records) {
        environment.writeError(`${logLine(record)}\n`);
      }
    },
    panicked: (instance, panic) => {
      failed = true;
      environment.writeError(unheardPanicText(instance, panic));
    },
    failed: () => failed,
  };
}

/** Starts `definition`'s `main` with `given`, its arguments; the exit code. */
function start(
  session: Session,
  definition: Definition,
  given: readonly unknown[],
  options: RunOptions,
): Promise<ExitCode> {
  const { runtime, environment } = session;
  const running = async () => {
    const deployed = runtime.deploy(encodeDefinition(definition));
    const name = randomUUID();
    if (options.store !== undefined) {
      environment.writeError(`ista: run ${name}\n`);
    }
    const { externs } = session;
    const started = deployed.start(name, { externs, arguments: given });
    return finish(session, deployed, await untilIdle(session, started));
  };
  return unlessRefused(running, (message) => {
    environment.writeError(`ista: ${message}\n`);
    return exitCodes.problems;
  });
}

/**
 * What `running`, `main`'s live run, ends with; once the process goes idle, nothing is left that
 * could settle a host's promise or come due, so `main` waits on nothing that can wake it.
 */
function untilIdle({ environment }: Session, running: Promise<Advanced>): Promise<Advanced> {
  return Promise.race([running, environment.idle.then(() => stuck)]);
}

/** How a `main` the process went idle under ended: waiting on nothing that can wake it. */
const stuck: Advanced = {
  state: { kind: 'waiting', until: undefined, watching: [] },
  spawned: [],
  logs: [],
};

/**
 * Prints how `main`'s live run ended: its logs, then its outcome, if it gives a value, or why it
 * didn't finish; a run in which an instance panicked unheard fails all the same.
 */
function finish(
  { runtime, store, reports, environment, main }: Session,
  program: DeployedProgram,
  { state, logs }: Advanced,
): ExitCode {
  reports.logs(logs);
  const { out, err, failed } = mainEndWritten(main, endOf(), reports.failed());
  environment.writeError(err);
  environment.write(out);
  return failed ? exitCodes.problems : exitCodes.clean;

  function endOf(): MainEnd {
    switch (state.kind) {
      case 'finished':
        return { kind: 'finished', outcome: program.outcomeText(state) };
      case 'panicked':
      case 'terminated':
        return { kind: 'panicked', message: state.message, trace: state.trace };
      default:
        return { kind: 'stuck', at: waitsOf(runtime, store) };
    }
  }
}

/** Where the store's instances that wait stand, the contexts `main` called among them. */
function waitsOf(runtime: Runtime, store: InstanceStore): readonly string[] {
  return store.instances().flatMap((instance) => {
    const { state, waitingAt } = runtime.inspect(instance);
    return state.kind === 'waiting'
      ? waitingAt.map(({ waypoint, location }) => waypoint ?? location)
      : [];
  });
}
