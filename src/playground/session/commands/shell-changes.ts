/**
 * What a shell tells its session changed outside any run: a panel's file, the project's files on
 * the disk. Each telling is counted, so a page hears another one as another value and does again
 * what it does of it (loads the panel, lists the files), however the tellings were held for it.
 */

import type { EventBody } from '../../protocol/page-events.ts';

/** A change a shell tells of. */
export type ShellChange =
  /** A panel's file changed: the pages load it again. */
  | { readonly kind: 'panel'; readonly panel: string }
  /** The project's files moved on the disk: a page that edits them reads them again. */
  | { readonly kind: 'disk' };

export class ShellChanges {
  readonly #panelAttempts = new Map<string, number>();
  #diskMoves = 0;

  /** The event that tells `change`, counted after the last of its kind. */
  told(change: ShellChange): EventBody {
    if (change.kind === 'disk') {
      this.#diskMoves += 1;
      return { kind: 'disk', moves: this.#diskMoves };
    }
    const attempt = (this.#panelAttempts.get(change.panel) ?? 0) + 1;
    this.#panelAttempts.set(change.panel, attempt);
    return { kind: 'panel', panel: change.panel, attempt };
  }
}
