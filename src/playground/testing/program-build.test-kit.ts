/**
 * A program's build from its text, as a test writes one in its own lines: laid in a workspace in
 * memory, alone or among other files of its project and of a package it links, and built as every
 * shell builds (build/workspace-build.ts). It reads no file, so a test outside the package takes
 * it by the package's name (run-kits.test-kit.ts).
 */

import { projectModuleId } from '../../compiler/program/module-ids.ts';
import { memoryWorkspace } from '../../editor/lsp/memory-workspace.test-kit.ts';
import {
  lockTextOf,
  manifest,
  pathLockedOf,
} from '../../project/packages/package-texts.test-kit.ts';
import type { HostAddress } from '../../runtime/host/boundary/host-modules.ts';
import { testSideRunner } from '../../runtime/host/side-program.test-kit.ts';
import type { BuildMade } from '../build/program-builds.ts';
import { builtFromWorkspace } from '../build/workspace-build.ts';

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

/** A program's lines as its text. */
export const program = (...lines: string[]): string => `${lines.join('\n')}\n`;
