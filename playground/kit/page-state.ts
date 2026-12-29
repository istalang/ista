/**
 * What is the page's own (docs/work/playground/design.md §3): a typed input, a filter, a folded
 * section, the open panels, the theme. Kept by the frame, outside any panel, by a key.
 *
 * A panel is unmounted whenever another takes its place, and its tab still counts; state inside
 * the panel's component would be lost with it, so a half typed answer would vanish at a look at
 * the logs. A run's state is never kept here: that is the session's, read through the view.
 */

import { createContext, useContext, useState, useSyncExternalStore } from 'react';

/** The page's own state, each part by its key. */
export interface PageState {
  readonly get: (key: string) => unknown;
  readonly set: (key: string, value: unknown) => void;
  readonly subscribe: (changed: () => void) => () => void;
}

/** A page's own state, with nothing in it yet. */
export function emptyPageState(): PageState {
  const held = new Map<string, unknown>();
  const listeners = new Set<() => void>();
  return {
    get: (key) => held.get(key),
    set: (key, value) => {
      held.set(key, value);
      for (const listener of [...listeners]) {
        listener();
      }
    },
    subscribe: (changed) => {
      listeners.add(changed);
      return () => {
        listeners.delete(changed);
      };
    },
  };
}

/** The page state of what a frame holds. */
export const PageStateContext = createContext<PageState | undefined>(undefined);

/**
 * The part of the page's own state at `key`, `initial` until set: as `useState`, but kept by the
 * page, so it outlives the component. Outside a page (a panel drawn alone) it is the component's.
 */
export function usePageState<Value>(key: string, initial: Value): [Value, (next: Value) => void] {
  const page = useContext(PageStateContext);
  const [own] = useState(emptyPageState);
  const state = page ?? own;
  const held = useSyncExternalStore(state.subscribe, () => state.get(key));
  return [held === undefined ? initial : (held as Value), (next) => state.set(key, next)];
}
