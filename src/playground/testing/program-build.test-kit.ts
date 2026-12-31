/**
 * A program's build from its text, as a test writes one in its own lines: laid in a workspace in
 * memory, alone or among other files of its project and of a package it links, and built as every
 * shell builds (build/workspace-build.ts). It reads no file, so a test outside the package takes
 * it by the package's name (run-kits.test-kit.ts).
 */

import { projectModuleId } from '../../compiler/program/module-ids.ts';
import { memoryWorkspace } from '../../editor/lsp/memory-workspace.test-kit.ts';
import { shopAndKitTexts } from '../../project/packages/package-texts.test-kit.ts';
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
  const { shop, lock, kit } = shopAndKitTexts();
  return {
    package: shop,
    'package-lock': lock,
    '../kit/package': kit,
    ...Object.fromEntries(Object.entries(modules).map(([name, text]) => [`../kit/${name}`, text])),
  };
}

/** A program's lines as its text. */
export const program = (...lines: string[]): string => `${lines.join('\n')}\n`;
