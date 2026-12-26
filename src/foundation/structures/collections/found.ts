/**
 * A map built from what a reading finds: a substitution of the variables something is known of,
 * the defaults of those that have one. A key the reading finds nothing for is left out, so the map
 * holds no undefined, and the keys keep their order.
 */

/** What `read` finds for each of `keys`, in their order; a key it finds nothing for left out. */
export function foundBy<Key, Found>(
  keys: Iterable<Key>,
  read: (key: Key) => Found | undefined,
): Map<Key, Found> {
  const found = new Map<Key, Found>();
  for (const key of keys) {
    const value = read(key);
    if (value !== undefined) {
      found.set(key, value);
    }
  }
  return found;
}
