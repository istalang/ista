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

/** Listeners, each told of whatever is said until it stops listening. */
interface Listeners<Said extends readonly unknown[]> {
  readonly tell: (...said: Said) => void;
  /** Tells `heard` from now on; what stops it. */
  readonly listen: (heard: (...said: Said) => void) => () => void;
  /** Lets go of every one. */
  readonly clear: () => void;
}

export function listeners<Said extends readonly unknown[] = []>(): Listeners<Said> {
  const held = new Set<(...said: Said) => void>();
  return {
    tell: (...said) => {
      // A listener may stop listening as it is told.
      for (const each of [...held]) {
        each(...said);
      }
    },
    listen: (heard) => {
      held.add(heard);
      return () => {
        held.delete(heard);
      };
    },
    clear: () => held.clear(),
  };
}

/** A store holding `initial`. */
export function stored<Value>(initial: Value): Store<Value> {
  let value = initial;
  const { tell, listen, clear } = listeners();
  return {
    get: () => value,
    set: (next) => {
      value = next;
      tell();
    },
    subscribe: listen,
    clear,
  };
}
