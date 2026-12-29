/**
 * The source files of a package as every app finds them (§13.1 project sources): each `.ista` file
 * under its root, by the rule of what a source is (files/source-rule.ts), which the project's files
 * list by (project-files.ts `sourcesIn`).
 */

import { sourceExtension } from '../foundation/language/names/source-files.ts';
import { packageRootOf } from './package-root.ts';
import type { ProjectFiles } from './project-files.ts';

/** Every source file of the package `cwd` lies in, from its root (package-root.ts), sorted. */
export function findProjectSources(cwd: string, files: ProjectFiles): readonly string[] {
  return files.sourcesIn(packageRootOf(cwd, files), sourceExtension);
}
