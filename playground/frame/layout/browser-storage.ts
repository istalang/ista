/**
 * What the page keeps in the browser across a reload: the browser's own storage, by key.
 *
 * A browser may refuse its storage (a private window, a full quota, one blocked) or hold what
 * another version of the page wrote: nothing kept is the answer to each, never a throw, since the
 * page works without.
 */

/** Where the page keeps what it keeps: the part of `Storage` used. */
export type KeepingStorage = Pick<Storage, 'getItem' | 'setItem'>;

/**
 * The browser's own storage, or one that keeps nothing where the browser refuses even to name
 * its own (a page with its storage blocked throws as `localStorage` is read).
 */
export function browserStorage(): KeepingStorage {
  try {
    return globalThis.localStorage;
  } catch {
    return { getItem: () => null, setItem: () => undefined };
  }
}

/** The text `storage` keeps at `key`; null where it keeps none, or refuses. */
export function writtenAt(storage: KeepingStorage, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

/** What the text `written` keeps, where `isKept` knows it; undefined where nothing it does. */
export function keptOf<Kept>(
  written: string | null,
  isKept: (value: unknown) => value is Kept,
): Kept | undefined {
  try {
    const kept: unknown = JSON.parse(written ?? 'null');
    return isKept(kept) ? kept : undefined;
  } catch {
    return undefined;
  }
}

/** What `storage` keeps at `key`, where `isKept` knows it; undefined where nothing it does. */
export const readKept = <Kept>(
  storage: KeepingStorage,
  key: string,
  isKept: (value: unknown) => value is Kept,
): Kept | undefined => keptOf(writtenAt(storage, key), isKept);

/** Keeps `value` at `key` in `storage`, where it takes it. */
export function keep(storage: KeepingStorage, key: string, value: unknown): void {
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Refused: the page goes on, and a reload begins without it.
  }
}
