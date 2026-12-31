/**
 * Which entries a recording build tells statement by statement as they run
 * (docs/arch/definition.md, "Recording"): every one written from a body, the author's, a linked
 * library's and the std's alike, so a line any of them ran is a line of the record. Left out are
 * an entry no trace shows, the language's own machinery (`untraced`), which has no frame to
 * stand in, and one lowering builds (a struct's, computing its fields' defaults), which has no body.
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
  readonly header: Pick<EntryHeader, 'untraced'>;
  readonly body: object | undefined;
}): boolean {
  const { tables, header, body } = entry;
  return tables.recording && header.untraced !== true && body !== undefined;
}
