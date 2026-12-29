/**
 * A module `ista build` writes (codegen/build/built-module.ts), written inside the package and
 * loaded, for the benchmarks and the build's tests: what they run is the build (`dist/`), which Node
 * loads itself (vitest.config.ts), the module importing the runtime library as `@istalang/ista/live` from
 * inside the package, never a linked install's.
 */

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { distRoot } from '../../test/built-modules.test-kit.ts';
import { whenFileDone } from '../../test/teardowns.ts';
import { builtModule } from '../codegen/build/built-module.ts';
import { releaseModule } from '../codegen/build/release-module.ts';
import type { Definition } from '../definition/tables/index.ts';
import { failureMessage } from '../foundation/language/failures/failure-messages.ts';
import type { LiveProgram, LiveStart } from './program.ts';

/** The module `text` written into a folder under `dist/`, removed after the file's tests, and loaded. */
export async function builtProgram(text: string): Promise<LiveProgram> {
  const folder = mkdtempSync(fileURLToPath(new URL('bench-', distRoot())));
  whenFileDone(() => {
    rmSync(folder, { recursive: true, force: true });
  });
  const file = join(folder, 'program.mjs');
  writeFileSync(file, text);
  return ((await import(pathToFileURL(file).href)) as { readonly default: LiveProgram }).default;
}

/** How `main` of the module `text` ends with `externs`: its text when finished, else how it ended. */
export async function endedAs(text: string, externs: LiveStart['externs']): Promise<string> {
  const ended = await (await builtProgram(text)).start(externs === undefined ? {} : { externs });
  if (ended.kind === 'finished') {
    return ended.encoded?.text ?? 'unencoded';
  }
  return ended.kind === 'failed' ? `panicked: ${failureMessage(ended.failure)}` : ended.kind;
}

/** The modules of `definition`'s two builds, each under its name: what must hold of both runs over them. */
export function buildsOf(definition: Definition) {
  return [
    ['debug', builtModule(definition)],
    ['release', releaseModule(definition)],
  ] as const;
}

/** How `main` ends in both builds of `definition` (`endedAs`); it throws where they end apart. */
export async function endedInBoth(
  definition: Definition,
  externs: LiveStart['externs'],
): Promise<string> {
  const [[, debug], [, release]] = buildsOf(definition);
  const ended = await endedAs(debug, externs);
  const releaseEnded = await endedAs(release, externs);
  if (releaseEnded !== ended) {
    throw new Error(`The release build ended as ${releaseEnded}, the debug build as ${ended}.`);
  }
  return ended;
}
