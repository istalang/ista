/**
 * The code a visitor wrote, kept across a reload (docs/work/playground/plan.md § P2c): which
 * example was open and its text as edited, in the browser's own storage, under one key.
 *
 * A browser may refuse its storage (a private window, a full quota) or hold what another version
 * of the page wrote: nothing kept is the answer to both, never a throw, since the page works
 * without.
 */

/** What is kept: the example open, and its text as it stood. */
export interface KeptCode {
  readonly example: string;
  readonly text: string;
}

/** Where code is kept: the part of `Storage` used. */
export type CodeStorage = Pick<Storage, 'getItem' | 'setItem'>;

const key = 'ista-playground-code';

function isKeptCode(value: unknown): value is KeptCode {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const { example, text } = value as Record<string, unknown>;
  return typeof example === 'string' && typeof text === 'string';
}

/** What `storage` keeps; undefined where it keeps nothing readable. */
export function readKeptCode(storage: CodeStorage): KeptCode | undefined {
  try {
    const kept: unknown = JSON.parse(storage.getItem(key) ?? 'null');
    return isKeptCode(kept) ? kept : undefined;
  } catch {
    return undefined;
  }
}

/** Keeps `code` in `storage`, where it takes it. */
export function keepCode(storage: CodeStorage, code: KeptCode): void {
  try {
    storage.setItem(key, JSON.stringify(code));
  } catch {
    // Refused: the page goes on, and a reload begins from the example.
  }
}

/**
 * The browser's own storage, or one that keeps nothing where the browser refuses even to name
 * its own (a page with its storage blocked throws as `localStorage` is read).
 */
export function browserStorage(): CodeStorage {
  try {
    return globalThis.localStorage;
  } catch {
    return { getItem: () => null, setItem: () => undefined };
  }
}
