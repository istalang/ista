/**
 * Which code a person wrote, as opposed to a library's: that of the root package's modules.
 *
 * A stand-in for the authored mark lowering writes on every build's entries, which another change
 * brings (docs/work/playground/debts.md): until then a recording build alone asks, here.
 */

import { rootCopy } from '../../../foundation/language/names/package-paths.ts';
import { type ModuleId, packageOfModule } from '../../program/module-ids.ts';

/** Whether `module` is of the root package, whose code is the person's own. */
export function isAuthored(module: ModuleId): boolean {
  return packageOfModule(module) === rootCopy;
}
