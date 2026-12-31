/**
 * What is the page's own (docs/arch/playground.md): a typed input, a filter, a folded
 * section, the open panels, the theme. Kept by the frame, outside any panel, by a key. The
 * frame and its own panels share one set of keys, on purpose; a plug-in's panel gets a part of
 * its own (`PageStateScope`).
 *
 * A panel is unmounted whenever another takes its place, and its tab still counts; state inside
 * the panel's component would be lost with it, so a half typed answer would vanish at a look at
 * the logs. A run's state is never kept here: that is the session's, read through the view.
 */

import { stored } from '@istalang/ista/playground';
import {
  createContext,
  createElement,
  type ReactNode,
  useContext,
  useEffect,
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
  const held = stored<ReadonlyMap<string, unknown>>(new Map());
  return {
    get: (key) => held.get().get(key),
    set: (key, value) => held.set(new Map(held.get()).set(key, value)),
    subscribe: held.subscribe,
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
  const read = () => state.get(key);
  const held = useSyncExternalStore(state.subscribe, read, read);
  return [
    held === undefined ? initial : (held as Value),
    (next) =>
      state.set(key, typeof next === 'function' ? (next as (held: Value) => Value)(now()) : next),
  ];
}

/**
 * What a person chose by hand at `key`, which holds until the page is led elsewhere: `led` is
 * what last led it (the opening of a panel, a line gone to), and a choice made before another
 * lead is none. With no lead (a new run dropped it, another panel was opened) nothing led the
 * page here since, and the choice holds.
 *
 * A choice another lead ended is forgotten in an effect, not only read as none: a lead is gone
 * later, and no lead cannot tell a choice still held from one already let go.
 */
export function useChosenUntil<Choice>(
  key: string,
  led: unknown,
): [Choice | undefined, (choice: Choice) => void] {
  const [chosen, setChosen] = usePageState<
    { readonly choice: Choice; readonly after: unknown } | undefined
  >(key, undefined);
  const isEnded = chosen !== undefined && led !== undefined && chosen.after !== led;
  useEffect(() => {
    if (isEnded) {
      setChosen(undefined);
    }
  });
  return [
    chosen === undefined || isEnded ? undefined : chosen.choice,
    (choice) => setChosen({ choice, after: led }),
  ];
}
