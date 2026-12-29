/**
 * What is the page's own (docs/work/playground/design.md §3): a typed input, a filter, a folded
 * section, the open panels, the theme. Kept by the frame, outside any panel, by a key. The
 * frame and its own panels share one set of keys, on purpose (a replay is the debugger's and the
 * timeline's); a plug-in's panel gets a part of its own (`PageStateScope`).
 *
 * A panel is unmounted whenever another takes its place, and its tab still counts; state inside
 * the panel's component would be lost with it, so a half typed answer would vanish at a look at
 * the logs. A run's state is never kept here: that is the session's, read through the view.
 */

import {
  createContext,
  createElement,
  type ReactNode,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';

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

/** The part of `state` under `name`: every key in it is its own, whatever else `state` holds. */
function scopedState(state: PageState, name: string): PageState {
  return {
    get: (key) => state.get(`${name}/${key}`),
    set: (key, value) => state.set(`${name}/${key}`, value),
    subscribe: state.subscribe,
  };
}

/**
 * Gives what is drawn inside a part of the page's state of its own, under `name`: where code of
 * several authors shares a page, none has to know the keys of another.
 */
export function PageStateScope({
  name,
  children,
}: {
  readonly name: string;
  readonly children: ReactNode;
}): ReactNode {
  const page = useContext(PageStateContext);
  const scoped = useMemo(() => page && scopedState(page, name), [page, name]);
  return createElement(PageStateContext, { value: scoped }, children);
}

/** A part's next value, or how it follows from the one held now (never a function itself). */
type Next<Value> = Value | ((held: Value) => Value);

/**
 * The part of the page's own state at `key`, `initial` until set: as `useState`, but kept by the
 * page, so it outlives the component. Outside a page (a panel drawn alone) it is the component's.
 * Set from what is held when an answer comes back, since more may have been typed while it was
 * awaited.
 */
export function usePageState<Value>(
  key: string,
  initial: Value,
): [Value, (next: Next<Value>) => void] {
  const page = useContext(PageStateContext);
  const [own] = useState(emptyPageState);
  const state = page ?? own;
  const now = (): Value => {
    const held = state.get(key);
    return held === undefined ? initial : (held as Value);
  };
  const held = useSyncExternalStore(state.subscribe, () => state.get(key));
  return [
    held === undefined ? initial : (held as Value),
    (next) =>
      state.set(key, typeof next === 'function' ? (next as (held: Value) => Value)(now()) : next),
  ];
}
