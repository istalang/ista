/** What the calls into an instance did in a segment (run/instances/segment-told.ts collects it). */

import type { Shown } from './record.ts';

/** What a call into an instance did in a segment, as its commit tells a host. */
export type CallRan =
  /** It began, a call of the function `function`: the one started, whatever wraps it. */
  | { readonly kind: 'began'; readonly function: number }
  /** It returned `value`, as its run's record shows one; none where no record is kept of it. */
  | { readonly kind: 'returned'; readonly value: Shown | undefined };
