/**
 * Which entries a recording build tells statement by statement as they run
 * (docs/arch/definition.md, "Recording"): those of the code a person wrote. Asked by each part of
 * lowering that writes what only such an entry holds, so the three can't disagree: where its
 * statements begin (flow/writer.ts), the calls its author wrote (flow/call-operations.ts) and its
 * variables (code/code-entry.ts).
 */

import type { ModuleId } from '../../program/module-ids.ts';
import type { DefinitionTables } from '../tables/tables.ts';
import { isAuthored } from './authored.ts';

/** Whether the entry of `module` written into `tables` is told statement by statement. */
export function isRecorded(entry: {
  readonly tables: Pick<DefinitionTables, 'recording'>;
  readonly module: ModuleId;
}): boolean {
  return entry.tables.recording && isAuthored(entry.module);
}
