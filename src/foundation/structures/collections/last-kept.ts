/**
 * The newest so many of things that keep coming, in the order they came: what bounds a record
 * nobody ends.
 *
 * - **`LastKept` is held and changed in place,** each thing by its key: a map keeps its entries in
 *   the order they were first set and drops its first without moving the rest, so a full one
 *   takes a thing as fast as an empty one, where a list shifted moves every thing it holds.
 * - **`withLast` gives a new list,** for a value shared as it stood, which is copied whichever way.
 */

/** The last `most` things given, by key, oldest first. */
export class LastKept<Key, Item> {
  readonly #most: number;
  readonly #items = new Map<Key, Item>();

  constructor(most: number) {
    this.#most = most;
  }

  /** Keeps `item` as the newest, or in the place its key has; what was dropped for it, if anything. */
  keep(key: Key, item: Item): readonly [Key, Item] | undefined {
    this.#items.set(key, item);
    if (this.#items.size <= this.#most) {
      return undefined;
    }
    const [oldest] = this.#items;
    if (oldest !== undefined) {
      this.#items.delete(oldest[0]);
    }
    return oldest;
  }

  get size(): number {
    return this.#items.size;
  }

  get(key: Key): Item | undefined {
    return this.#items.get(key);
  }

  drop(key: Key): void {
    this.#items.delete(key);
  }

  clear(): void {
    this.#items.clear();
  }

  /** The things kept with their keys, oldest first; one may be dropped as they are read. */
  entries(): IterableIterator<[Key, Item]> {
    return this.#items.entries();
  }

  /** The things kept, oldest first. */
  values(): IterableIterator<Item> {
    return this.#items.values();
  }
}

/** `items` with `item` after them, the last `most` of them all. */
export const withLast = <Item>(
  items: readonly Item[],
  item: Item,
  most: number,
): readonly Item[] => [...items.slice(Math.max(0, items.length + 1 - most)), item];
