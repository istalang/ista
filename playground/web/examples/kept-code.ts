/**
 * The code a visitor wrote, kept across a reload: which
 * example was open, its text as edited and the breakpoints in it, in the browser's own storage, under one key.
 *
 * A browser may refuse its storage (a private window, a full quota) or hold what another version
 * of the page wrote: nothing kept is the answer to both, never a throw, since the page works
 * without.
 */

import type { Commands } from '@istalang/ista/playground';

/** The breakpoints, as a session is given them: the program's by the lines of the text kept. */
type Breakpoints = Required<Omit<Commands['breakpoints']['command'], 'texts'>>;

/** What is kept: the example open, its text as it stood, and where its runs stop. */
export interface KeptCode {
  readonly example: string;
  readonly text: string;
  readonly breakpoints?: Breakpoints;
}

/** Where code is kept: the part of `Storage` used. */
export type CodeStorage = Pick<Storage, 'getItem' | 'setItem'>;

const key = 'ista-playground-code';

/** Whether `value` is breakpoints as a page keeps them; none, as an older page kept, are too. */
function isBreakpoints(value: unknown): boolean {
  if (value === undefined) {
    return true;
  }
  const { at, on } = (value ?? {}) as Record<string, unknown>;
  return (
    typeof on === 'boolean' &&
    Array.isArray(at) &&
    at.every(
      (each: Partial<Record<'module' | 'line' | 'on', unknown>> | null) =>
        typeof each?.module === 'string' &&
        typeof each.line === 'number' &&
        typeof each.on === 'boolean',
    )
  );
}

function isKeptCode(value: unknown): value is KeptCode {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const { example, text, breakpoints } = value as Record<string, unknown>;
  return typeof example === 'string' && typeof text === 'string' && isBreakpoints(breakpoints);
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
