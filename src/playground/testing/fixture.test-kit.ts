/**
 * The fixture project of the playground's tests (testing/fixture/): its program built as a
 * playground builds one, from texts in memory through the served projects' workspace, with its
 * mail host listed; and any other program a test writes, built the same way.
 */

import { readFileSync } from 'node:fs';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { projectModuleId } from '../../compiler/program/module-ids.ts';
import { memoryWorkspace } from '../../editor/lsp/memory-workspace.test-kit.ts';
import { textModuleAddress } from '../../foundation/language/names/module-addresses.ts';
import { rootCopy } from '../../foundation/language/names/package-paths.ts';
import type { HostAddress } from '../../runtime/host/boundary/host-modules.ts';
import { testSideRunner } from '../../runtime/host/side-program.test-kit.ts';
import { builtFromWorkspace } from '../build/workspace-build.ts';
import type { BuildMade } from '../session/builds.ts';

const fixture = new URL('./fixture/', import.meta.url);

/** The fixture's program text. */
export const fixtureProgram = readFileSync(fileURLToPath(new URL('main.ista', fixture)), 'utf8');

let loads = 0;

/**
 * The fixture's mail host as a program lists it. Each address is one no runner loaded yet: a
 * runner in the test's thread shares the thread's modules, where a real one loads its own, so a
 * test's stand-in starts clean only at an address of its own.
 */
export function mailHost(): HostAddress {
  loads += 1;
  const url = new URL(`host/mail.ts?load=${loads}-${process.pid}`, fixture);
  return { host: '/pkg/host/mail.ts', url: url.href, path: 'host/mail.ts', copy: rootCopy };
}

/** A host module written as `text`, listed as `host`: one a test writes in its own lines. */
export function writtenHost(host: string, text: string): HostAddress {
  loads += 1;
  const url = textModuleAddress(`// ${loads}\n${text}`);
  return { host, url, path: host, copy: rootCopy };
}

/** The build of the program whose `main` module is `main`, with `hosts` listed. */
export function buildOf(main: string, hosts: readonly HostAddress[] = []): BuildMade {
  const workspace = memoryWorkspace({ main });
  return { ...builtFromWorkspace(workspace, projectModuleId('main'), testSideRunner), hosts };
}

/** The fixture's build, with its mail host at an address of its own. */
export const fixtureBuild = (): BuildMade => buildOf(fixtureProgram, [mailHost()]);

/** A program's lines as its text. */
export const program = (...lines: string[]): string => `${lines.join('\n')}\n`;
