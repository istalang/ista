/**
 * A part of the page's own state the browser keeps across a reload (browser-storage.ts): a
 * person's choice of how the page is laid, which a reload should not undo. Held as the rest of the
 * page's state is (kit/page-state.ts), read from the browser until first set, and written there
 * at every set. One hook for each such part, so none keeps by a way of its own.
 */

import { useMemo } from 'react';
import { usePageState } from '../../kit/page-state.ts';
import { browserStorage, keep, keptOf, readKept, writtenAt } from './browser-storage.ts';

/**
 * What the browser keeps at `key`, `initial` where it keeps nothing `isKept` knows, and how it is
 * set: to a value, or to what follows from the one held, so two sets in one press are both kept.
 */
export function useKept<Kept>(
  key: string,
  isKept: (value: unknown) => value is Kept,
  initial: Kept,
): readonly [Kept, (next: Kept | ((held: Kept) => Kept)) => void] {
  const [held, setHeld] = usePageState<Kept | undefined>(key, undefined);
  const kept = (): Kept => readKept(browserStorage(), key, isKept) ?? initial;
  // One value while the browser keeps one text: whoever asks by it asks again only as it changes.
  const written = writtenAt(browserStorage(), key);
  const read = useMemo(() => keptOf(written, isKept) ?? initial, [written, isKept, initial]);
  return [
    held ?? read,
    (next) =>
      setHeld((now) => {
        const from = now ?? kept();
        const value = typeof next === 'function' ? (next as (held: Kept) => Kept)(from) : next;
        keep(browserStorage(), key, value);
        return value;
      }),
  ];
}
