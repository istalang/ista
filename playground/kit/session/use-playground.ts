/**
 * `usePlayground`: a session as a React component reads it (docs/arch/playground.md).
 * It binds the package's one projection (`viewOf`) to React and adds nothing: every panel and the
 * frame read the same value, so none keeps a copy of the run.
 *
 * The view is made and closed by whoever holds the session (a page's entry), never by a
 * component: making one opens the event stream, which no render may do (React renders twice in
 * development, and would leave a stream open and close the one in use).
 */

import type { View, Viewed } from '@istalang/ista/playground';
import { useSyncExternalStore } from 'react';

/** What `view` shows now, read again at each change. */
export function usePlayground(view: View): Viewed {
  // The same reading where a page is rendered to markup, which subscribes to nothing.
  return useSyncExternalStore(view.subscribe, view.get, view.get);
}
