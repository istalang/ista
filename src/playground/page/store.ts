/**
 * A store of one value, as a page holds what it shows: `get` gives the same object until it is
 * set, and `subscribe` tells of each change, which is what React's `useSyncExternalStore` takes.
 * A page's view is one (view.ts), and so is whatever state a page keeps beside it.
 */

/** A value read and listened to. */
export interface Stored<Value> {
  readonly get: () => Value;
  /** Calls `changed` after each change; what stops it. */
  readonly subscribe: (changed: () => void) => () => void;
}

/** A store its owner sets. */
export interface Store<Value> extends Stored<Value> {
  readonly set: (next: Value) => void;
  /** Lets go of every listener. */
  readonly clear: () => void;
}

/** A store holding `initial`. */
export function stored<Value>(initial: Value): Store<Value> {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set: (next) => {
      value = next;
      // A listener may stop listening as it is told.
      for (const listener of [...listeners]) {
        listener();
      }
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    clear: () => listeners.clear(),
  };
}
