/**
 * A project's workspace over texts in memory, as a page with no disk makes one: the files seam
 * over the texts (project/files/memory-files.ts) served as a project (served-projects.ts), so a
 * test builds from the same workspace an editor's server holds.
 */

import { resolve } from 'pathe';
import { memoryFiles } from '../../project/files/memory-files.ts';
import { testSideRunner } from '../../runtime/host/side-program.test-kit.ts';
import type { Workspace } from '../language-service/workspace.ts';
import { servedProjects } from './served-projects.ts';

/** Where a test's project lies in memory. */
const root = '/project';

/**
 * The workspace of the project holding `texts`, by module name: `<name>.ista` at its root, the
 * module `/pkg/<name>`; one named from outside the root (`../kit/api`) is a file of a folder
 * beside it, a package the project links.
 */
export function memoryWorkspace(texts: Readonly<Record<string, string>>): Workspace {
  const files = memoryFiles(
    new Map(Object.entries(texts).map(([name, text]) => [resolve(root, `${name}.ista`), text])),
  );
  return servedProjects(root, { files, sideRunner: testSideRunner }).of(`file://${root}/`)
    .workspace;
}
