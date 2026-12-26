/**
 * What is derived from an object that may change in place (a run's composite value): each kind of
 * derived data is a `Derived`, and all of one object's sit in one record, so the one who changes
 * the object forgets them all at once (`forgetDerived`) and a new kind joins by being made, with
 * no list of caches to keep. `memo` over an immutable key needs none of this.
 *
 * A record holds its values weakly by their `Derived`: a kind that lives as long as one run (what
 * the run wrote a value as) leaves nothing on a value that outlives it, such as a constant.
 */

const records = new WeakMap<object, WeakMap<object, unknown>>();

/** One kind of data derived from objects, kept until its object is forgotten. */
export class Derived<Value> {
  /** What was kept for `of`; undefined when nothing was, or it was forgotten since. */
  get(of: object): Value | undefined {
    return records.get(of)?.get(this) as Value | undefined;
  }

  /** Whether something is kept for `of`. */
  has(of: object): boolean {
    return records.get(of)?.has(this) === true;
  }

  /** Keeps `value` for `of`, until `of` is forgotten. */
  set(of: object, value: Value): void {
    let record = records.get(of);
    if (record === undefined) {
      record = new WeakMap();
      records.set(of, record);
    }
    record.set(this, value);
  }

  /** Forgets this kind alone for `of`, whose change leaves its other derived data true. */
  delete(of: object): void {
    records.get(of)?.delete(this);
  }
}

/** Forgets everything derived from `of`, which changed in place. */
export function forgetDerived(of: object): void {
  records.delete(of);
}
