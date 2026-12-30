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
import { lockTextOf, manifest, pathLockedOf } from '../../project/packages/packages.test-kit.ts';
import { type HostAddress, rootHost } from '../../runtime/host/boundary/host-modules.ts';
import { testSideRunner } from '../../runtime/host/side-program.test-kit.ts';
import type { BuildMade } from '../build/program-builds.ts';
import { builtFromWorkspace } from '../build/workspace-build.ts';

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
  return rootHost('/pkg/host/mail.ts', url.href);
}

/** A host module written as `text`, listed as `host`: one a test writes in its own lines. */
export function writtenHost(host: string, text: string): HostAddress {
  loads += 1;
  return rootHost(host, textModuleAddress(`// ${loads}\n${text}`));
}

/**
 * The build of the program whose `main` module is `main`, with `hosts` listed, among `others`,
 * each a file of its project by its name without `.ista`.
 */
export function buildOf(
  main: string,
  hosts: readonly HostAddress[] = [],
  others: Readonly<Record<string, string>> = {},
): BuildMade {
  const workspace = memoryWorkspace({ ...others, main });
  return { ...builtFromWorkspace(workspace, projectModuleId('main'), testSideRunner), hosts };
}

/**
 * The files of a project linking, at `/lib/kit`, a package in the folder beside its own, whose
 * modules are `modules` by name: what `buildOf` takes as a program's others.
 */
export function linkedKit(modules: Readonly<Record<string, string>>): Record<string, string> {
  const kit = ['example.com/acme/kit', '1.0.0'] as const;
  const shop = manifest('example.com/acme/shop', '1.0.0', '"/lib/kit": Source.Path(dir: "../kit")');
  // The loader keeps a linked package's files for as long as its root's manifest reads the same
  // (docs/work/playground/debts.md, P4a), so each kit's root reads as its own.
  const linking = `# Links a kit of ${Object.keys(modules)
    .toSorted((a, b) => a.localeCompare(b))
    .join(', ')}.\n${shop}`;
  return {
    package: linking,
    'package-lock': lockTextOf([['/lib/kit', pathLockedOf(...kit, '../kit')]]),
    '../kit/package': manifest(...kit),
    ...Object.fromEntries(Object.entries(modules).map(([name, text]) => [`../kit/${name}`, text])),
  };
}

/** The fixture's build, with its mail host at an address of its own. */
export const fixtureBuild = (): BuildMade => buildOf(fixtureProgram, [mailHost()]);

/** A program's lines as its text. */
export const program = (...lines: string[]): string => `${lines.join('\n')}\n`;
