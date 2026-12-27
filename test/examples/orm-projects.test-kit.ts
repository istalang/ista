/**
 * Projects over the ORM's library (examples/orm/library) for tests of what checking its tables
 * costs: a temporary package linking the library by path, as its lockfile pins it, holding the
 * modules a test gives.
 */

import { realpathSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tempProject } from '../project.test-kit.ts';

const library = fileURLToPath(new URL('../../examples/orm/library', import.meta.url));

/** A project linking the ORM's library, holding `modules`, each by its file's name. */
export function ormProject(modules: Readonly<Record<string, string>>): string {
  const project = realpathSync(tempProject(modules));
  const dir = relative(project, library);
  writeFileSync(
    join(project, 'package.ista'),
    `from '/std/package' import Package, Source
const package = Package:
  name: "example.com/orm/tables"
  version: "0.1.0"
  ista: "^0.1"
  license: "UNLICENSED"
  links:
    "/lib/orm": Source.Path(dir: "${dir}")
`,
  );
  writeFileSync(
    join(project, 'package-lock.ista'),
    `from '/std/package' import Lock, Locked, Pinned
const lock = Lock:
  packages:
    "/lib/orm": Locked:
      name: "github.com/istalang/ista/examples/orm/library"
      version: "0.1.0"
      source: Pinned.Path(dir: "${dir}")
`,
  );
  return project;
}
