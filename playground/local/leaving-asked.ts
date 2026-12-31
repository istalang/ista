/**
 * The browser's own question before `ista dev`'s page is left while a file is unsaved: what was
 * typed is nowhere but in the page, and a reload, the page's own too (a server of another
 * protocol), would drop it. The browser's words, since a page may give none of its own.
 */

import type { Stored } from '@istalang/ista/playground';

/** Has the browser ask before the page is left while a file of `unsaved` is; what stops it. */
export function leavingAsked(unsaved: Stored<ReadonlySet<string>>): () => void {
  const asked = (event: BeforeUnloadEvent) => {
    if (unsaved.get().size > 0) {
      event.preventDefault();
    }
  };
  globalThis.addEventListener('beforeunload', asked);
  return () => globalThis.removeEventListener('beforeunload', asked);
}
