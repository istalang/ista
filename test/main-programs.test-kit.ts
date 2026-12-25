/**
 * A program whose live `main` runs ista code, as text: the one spelling of the live `main` that runs
 * an ista function in a context of its own (§17.1). Apart from what runs such a program
 * (main-runs.test-kit.ts), so the profiling scripts, which load the build (scripts/profile/
 * from-dist.ts), write their programs with it: the running kit reaches exports only tests use, which
 * the build drops.
 */

import { blockUnder } from '../src/compiler/parser/parse.test-kit.ts';

/** The import every program running ista code from a live `main` starts with. */
export const runtimeImport = "from '/std/runtime' import * as runtime";

/**
 * The live function `live`, giving a `result` (none when undefined), that runs the ista call `call`
 * in a context of its own: what a program's live code does to run ista code (§17.1).
 */
export function liveMain(
  result?: string,
  { call = '_main()', live = 'main' }: { readonly call?: string; readonly live?: string } = {},
): string {
  return `live async fn ${live}()${gives(result)}: ${contextRun(call)}`;
}

/** The ista call `call`, run in a context of its own from live code, awaited (§17.1). */
export function contextRun(call: string): string {
  return `await runtime.run(runtime.id()) ${call}`;
}

/** A function head's result: ` -> result`, or nothing when `result` is undefined. */
function gives(result: string | undefined): string {
  return result === undefined ? '' : ` -> ${result}`;
}

/**
 * A program whose live `main` runs an ista `_main` giving `result` (none when undefined), after
 * `declarations`: `body`, one line or several, is `_main`'s body written as at a module's top
 * level, each line indented under `_main` here.
 */
export function programRunning(
  result: string | undefined,
  body: string,
  ...declarations: string[]
): string {
  // Declarations a host test shares may hold the runtime's import already: it is written once.
  return [
    ...declarations.filter((line) => line !== runtimeImport),
    runtimeImport,
    liveMain(result),
    blockUnder(`ista async fn _main()${gives(result)}:`, body),
  ].join('\n');
}
