/** A browser's storage for a test: what is set is held, `held` before anything is. */

import type { KeepingStorage } from './browser-storage.ts';

export function storageHolding(held?: string): KeepingStorage {
  const kept = new Map<string, string>();
  return {
    getItem: (key) => kept.get(key) ?? held ?? null,
    setItem: (key, value) => {
      kept.set(key, value);
    },
  };
}
