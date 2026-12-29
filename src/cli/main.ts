#!/usr/bin/env node

/**
 * The `ista` executable: binds the CLI to this process's working directory, output streams, exit
 * code and running out of work (`beforeExit`, which Node emits when nothing is left that could
 * settle a promise). Everything else lives in cli.ts, which tests run in-process.
 *
 * Where the project it is run in installed a toolchain of its own, that one runs the command line
 * in its place (local-toolchain.ts), in a process of its own whose streams and exit code are this
 * one's.
 */

import { spawnSync } from 'node:child_process';
import process from 'node:process';
import { diskFiles } from '../project/files/disk-files.ts';
import { runCli } from './cli.ts';
import { type ExitCode, exitCodes } from './command.ts';
import { workerSideRunnerOf } from './commands/side-runs/runners.ts';
import { localToolchain } from './local-toolchain.ts';

const local = localToolchain(process.cwd());

process.exitCode =
  local === undefined
    ? await ownRun()
    : (spawnSync(process.execPath, [local, ...process.argv.slice(2)], { stdio: 'inherit' })
        .status ?? exitCodes.couldNotRun);

/** Runs the command line on this toolchain; its exit code. */
function ownRun(): Promise<ExitCode> {
  return runCli(process.argv.slice(2), {
    cwd: process.cwd(),
    files: diskFiles,
    write: (text) => process.stdout.write(text),
    writeError: (text) => process.stderr.write(text),
    idle: new Promise((resolve) => {
      process.once('beforeExit', () => {
        resolve();
      });
    }),
    stdio: { input: process.stdin, output: process.stdout },
    localRepositories: false,
    sideRunner: workerSideRunnerOf,
  });
}
