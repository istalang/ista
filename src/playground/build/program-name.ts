/**
 * What a page calls the program it shows: the name of the project's own package. `program` in
 * the interface is the build's hash, another at every build, and names nothing to a person.
 */

import type { ProgramInterface } from '../../definition/formats/interface.ts';
import { packageRoot } from '../../foundation/language/names/path-segments.ts';

/** The name of the package `program` is the root of; none where the project has no manifest. */
export function programName({ packages }: Pick<ProgramInterface, 'packages'>): string | undefined {
  return Object.hasOwn(packages, packageRoot) ? packages[packageRoot]?.name : undefined;
}
