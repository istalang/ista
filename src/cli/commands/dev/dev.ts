/**
 * `ista dev [entry]`: a project's playground on this machine
 * (docs/arch/playground.md). It builds the program `entry` names, a program of the
 * package or a file's path (compile-entry.ts), runs it in a session in this process, on a runner
 * in a thread of its own, and serves the page that shows and drives it, with the panels of the
 * host modules its manifest lists for it. The page edits the project's own files, on a language
 * server this process runs, and saves them to the disk; what the person's own editor writes
 * there, the page takes in. A change there builds nothing: the page is told the disk moved, and
 * a build is the page's to ask for.
 *
 * - **It prints the page's address and runs until it is stopped.** The address holds the
 *   project's token, the same at every run (dev/admission/token.ts), on a port fixed unless `--port` names
 *   another: a page left open finds a restarted `ista dev` where it was.
 * - **A program with errors is no reason to stop:** its diagnostics are the page's to show, and
 *   the next build is asked for as any is. Only an entry that names no program, or a port in use, stops
 *   it before it serves: exit code 2.
 * - **What a stand-in keeps on disk goes with it:** its runners' stand-ins are given a folder of
 *   this run's (scratch.ts), removed when it ends.
 * - **Only the listed host modules are loaded,** as `ista run` loads them, in the
 *   runner's thread, never in this process.
 */

import { homedir } from 'node:os';
import { join } from 'node:path';
import { InvalidArgumentError } from 'commander';
import { thrownMessage } from '../../../foundation/structures/thrown.ts';
import { keptDiskFiles } from '../../../project/files/disk-files.ts';
import { toolchainFile } from '../../../project/toolchain/toolchain-files.ts';
import { type CommandDefinition, exitCodes } from '../../command.ts';
import { type ConstantFuelOption, entryFileOf, withConstantFuel } from '../../compile-entry.ts';

/** The port `ista dev` listens at when none is named. */
const defaultPort = 4780;

const lastPort = 65_535;

interface DevOptions extends ConstantFuelOption {
  readonly port: number;
}

/** `--port`'s number; refused where it is no port. */
function portOf(text: string): number {
  const port = Number(text);
  if (!Number.isInteger(port) || port < 0 || port > lastPort) {
    throw new InvalidArgumentError('a port, from 0 (any free one) to 65535');
  }
  return port;
}

export const defineDevCommand: CommandDefinition = (cli, { environment, exitWith }) => {
  withConstantFuel(
    cli
      .command('dev')
      .description("serve a program's playground on this machine, built again when its page asks")
      .argument('[entry]', "a program of the package (default: main), or a file's path")
      .option('--port <port>', 'the port to listen at, 0 for any free one', portOf, defaultPort),
  ).action(async (entry: string | undefined, { port, constantFuel }: DevOptions) => {
    const sideRunner = await environment.sideRunner(constantFuel);
    const located = entryFileOf(environment, entry, sideRunner);
    if ('exit' in located) {
      exitWith(located.exit);
      return;
    }
    const [{ startedPlayground }, { threadRunner }, { scratchFolder }] = await Promise.all([
      import('./dev-playground.ts'),
      import('../../../playground/runner/thread-runner.ts'),
      import('./scratch.ts'),
    ]);
    const scratch = scratchFolder();
    try {
      const { address } = await startedPlayground({
        program: { cwd: environment.cwd, entry, located },
        files: keptDiskFiles,
        sideRunner,
        port,
        runners: () => threadRunner(scratch),
        page: toolchainFile(join('dist', 'playground-page')),
        tokens: join(homedir(), '.ista', 'dev'),
        failed: (message) => environment.writeError(`ista: ${message}\n`),
      });
      environment.write(`${address}\n`);
    } catch (error) {
      environment.writeError(`ista: ${thrownMessage(error)}\n`);
      exitWith(exitCodes.couldNotRun);
      return;
    }
    // The server keeps the process running until it is stopped.
    await new Promise<never>(() => undefined);
  });
};
