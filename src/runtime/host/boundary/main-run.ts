/**
 * A program's `main` run as a command (§17.1), as each runner of one writes it: `ista run`
 * (cli/commands/run.ts), over a host's runtime and its store, and a standalone build run by itself
 * (live/standalone.ts), over a live start. Each reads how its own run ended and words it here, so
 * the two read alike: what `main` is given, its outcome on the output, and on the error stream its
 * panic with its trace, an instance that panicked with no call hearing it, or that it waits on
 * nothing that can wake it. Log records are `logLine`'s (log-lines.ts).
 */

import type { ProgramMain } from '../../../definition/run/program-main.ts';
import type { ReportedPanic } from '../binding/index.ts';

/** How a `main` run as a command ended. */
export type MainEnd =
  /** With its outcome as JSON text; none where its start encodes none. */
  | { readonly kind: 'finished'; readonly outcome: string | undefined }
  | ({ readonly kind: 'panicked' } & ReportedPanic)
  /** Waiting on nothing that can wake it, at each of `at` where the runner knows. */
  | { readonly kind: 'stuck'; readonly at: readonly string[] };

/**
 * What `main` is started with for `given`, the command line's arguments; or, as text, why they
 * can't be given to the main of `program`, as messages name it.
 */
export function mainArguments(
  main: ProgramMain,
  given: readonly string[],
  program: string,
): readonly unknown[] | string {
  if (main.takesArguments) {
    return [given];
  }
  return given.length === 0
    ? []
    : `${program}'s 'main' takes no arguments: declare 'main(args: Array<String>)' to read ${given.join(' ')}.`;
}

/** What is written of an instance that panicked with no call hearing it, which fails the run. */
export function unheardPanicText(instance: string, { message, trace }: ReportedPanic): string {
  return `ista: instance ${instance} panicked: ${message}\n${trace}\n`;
}

/**
 * What is written of how `main`'s run ended, to the output and to the error stream, and whether
 * the command failed: a run in which an instance panicked `unheard` fails though `main` finished.
 */
export function mainEndWritten(
  main: ProgramMain,
  end: MainEnd,
  unheard: boolean,
): { readonly out: string; readonly err: string; readonly failed: boolean } {
  switch (end.kind) {
    case 'finished': {
      const shown = main.givesValue && end.outcome !== undefined;
      return { out: shown ? `${end.outcome}\n` : '', err: '', failed: unheard };
    }
    case 'panicked':
      return { out: '', err: `panic: ${end.message}\n${end.trace}\n`, failed: true };
    default: {
      const at = end.at.length === 0 ? '' : `, at ${end.at.join(', ')}`;
      return {
        out: '',
        err: `ista: main waits on nothing that can wake it${at}.\n`,
        failed: true,
      };
    }
  }
}
