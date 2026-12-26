/**
 * A start as the tables list it (tables.ts `startIndex`): the entry a host starts it through, and
 * its row of the Definition's starts.
 */

import type { Start } from '../../../definition/tables/index.ts';
import { type LoweredEntry, startDeclarationOf } from './entries.ts';

/** The entry a host starts through: a function's start entry, or a side program's call. */
export type StartedEntry = Extract<LoweredEntry, { readonly kind: 'start' | 'sideCall' }>;

/**
 * A start listed: the entry a host starts it through, and its row of the Definition's starts. Rows
 * of one key name different declarations only where their keys clash, which refuses the build.
 */
export interface ListedStart {
  readonly started: StartedEntry;
  readonly row: Start;
}

/** What a start listed as `started` starts: a function's declaration, or where a side call stands. */
export function declarationListed(started: StartedEntry) {
  return started.kind === 'start' ? startDeclarationOf(started.target) : started.anchor;
}
