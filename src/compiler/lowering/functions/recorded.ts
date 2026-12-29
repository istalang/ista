/**
 * Which entries a recording build tells statement by statement as they run
 * (docs/arch/definition.md, "Recording"): those of the code a person wrote. Asked by each part of
 * lowering that writes what only such an entry holds, so the three can't disagree: where its
 * statements begin (flow/statement-starts.ts), the calls its author wrote
 * (flow/call-operations.ts) and its variables (code/code-entry.ts).
 *
 * The code a person wrote is that of the root package's modules, asked here as a stand-in for the
 * authored mark lowering writes on every build's entries, which another change brings
 * (docs/work/playground/debts.md).
 */

import { rootCopy } from '../../../foundation/language/names/package-paths.ts';
import { type ModuleId, packageOfModule } from '../../program/module-ids.ts';
import type { DefinitionTables } from '../tables/tables.ts';

/** Whether the entry of `module` written into `tables` is told statement by statement. */
export function isRecorded(entry: {
  readonly tables: Pick<DefinitionTables, 'recording'>;
  readonly module: ModuleId;
}): boolean {
  return entry.tables.recording && packageOfModule(entry.module) === rootCopy;
}
