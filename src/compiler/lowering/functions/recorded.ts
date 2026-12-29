/**
 * Which entries a recording build tells statement by statement as they run
 * (docs/arch/definition.md, "Recording"): those written from a body of the code its author wrote
 * (tables/instances/entry-marks.ts `authored`); an entry lowering builds (a struct's, computing
 * its fields' defaults) is told as a frame alone, as it keeps no such mark (code/code-entry.ts).
 * Asked once per entry, as its lowering begins, and kept on its context (`recorded`), which each
 * part of lowering writing what only such an entry holds reads, so the three can't disagree:
 * where its statements begin (flow/statement-starts.ts), the calls its author wrote
 * (flow/call-operations.ts) and its variables (code/code-entry.ts).
 */

import type { DefinitionTables, EntryHeader } from '../tables/tables.ts';

/**
 * Whether the entry of `header` written into `tables` from `body`, none where lowering builds it,
 * is told statement by statement.
 */
export function isRecorded(entry: {
  readonly tables: Pick<DefinitionTables, 'recording'>;
  readonly header: Pick<EntryHeader, 'authored'>;
  readonly body: object | undefined;
}): boolean {
  const { tables, header, body } = entry;
  return tables.recording && header.authored === true && body !== undefined;
}
