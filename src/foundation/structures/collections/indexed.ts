/**
 * A list searched by a key of its items again and again, indexed once: a struct's fields each asked
 * for by name, a union's members each asked whether a key is among them. A search from the front
 * (`find`, `findIndex`) costs the list each time, so a list asked about once for each of its items
 * costs its length squared; the index is kept as long as the list is, by the list itself.
 *
 * So the list must be one that is kept: read again, the very array. A list built afresh for each
 * search is indexed afresh each time, which costs more than the search it replaces.
 *
 * The first item of each key is the one found, as a search from the front finds it, and an item
 * whose key is undefined is found by none.
 */

import { memo } from '../memo/index.ts';

/** An item found in a list, and where it stands there. */
export interface Placed<Item> {
  readonly item: Item;
  readonly index: number;
}

/** What `indexedBy` gives: the first item of each key of a list, indexed once per list. */
export type Index<Item, Key> = (items: readonly Item[]) => ReadonlyMap<Key, Placed<Item>>;

/**
 * A reader of lists by `keyOf`, each list indexed the first time it is read (the banner). Made once
 * per key, at a module's top level, since the index is kept by the reader.
 */
export function indexedBy<Item, Key>(keyOf: (item: Item) => Key | undefined): Index<Item, Key> {
  const indexes = new WeakMap<readonly Item[], ReadonlyMap<Key, Placed<Item>>>();
  return (items) =>
    memo(indexes, items, () => {
      const first = new Map<Key, Placed<Item>>();
      for (const [index, item] of items.entries()) {
        const key = keyOf(item);
        if (key !== undefined && !first.has(key)) {
          first.set(key, { item, index });
        }
      }
      return first;
    });
}
