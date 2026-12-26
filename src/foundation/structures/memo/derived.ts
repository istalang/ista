/**
 * What is derived from an object that may change in place (a run's composite value): each kind of
 * derived data is a cache made here, so the one who changes the object forgets it of every kind at
 * once (`forgetDerived`), and a new kind joins by being made, with no list of caches to keep.
 * `memo` over an immutable key needs none of this.
 *
 * - **A kind lasts as long as the process:** a module makes it once. A cache that lives with a run
 *   or a program is its owner's to forget, since one kept here would outlive it.
 * - **One `WeakMap` a kind,** not one record an object: every composite of a value an instance
 *   persists is given a depth, and a record each cost them six times the memory of an entry.
 */

const kinds: WeakMap<object, unknown>[] = [];

/** A cache of one kind of data derived from objects, each kept until its object is forgotten. */
export function derived<Value>(): WeakMap<object, Value> {
  const kind = new WeakMap<object, Value>();
  kinds.push(kind);
  return kind;
}

/** Forgets what every kind derived from `of`, which changed in place. */
export function forgetDerived(of: object): void {
  for (const kind of kinds) {
    kind.delete(of);
  }
}
