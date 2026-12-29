/**
 * `usePlayground`: a session as a React component reads it (docs/work/playground/design.md §3).
 * It binds the package's one projection (`viewOf`) to React and adds nothing: every panel and the
 * frame read the same value, so none keeps a copy of the run.
 */

import { type Transport, type View, type Viewed, viewOf } from '@istalang/ista/playground';
import { useEffect, useState, useSyncExternalStore } from 'react';

/** The view of the session `transport` reaches, let go of when the component is. */
export function usePlayground(transport: Transport): View {
  const [view] = useState(() => viewOf(transport));
  useEffect(() => view.close, [view]);
  return view;
}

/** What `view` shows now, read again at each change. */
export function useViewed(view: View): Viewed {
  return useSyncExternalStore(view.subscribe, view.get);
}
