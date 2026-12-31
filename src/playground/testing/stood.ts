/**
 * Waiting for a stored value to stand some way, in a test: of a page's view over a session in the
 * test's thread, over `ista dev`'s server, or of any other store. One home for it, so every such
 * wait fails alike, saying what it waited for, and none polls.
 */

import type { Stored } from '../page/store.ts';

/** How one wait is bounded and worded. */
export interface Waited<Value> {
  /** How long it waits before it fails, in milliseconds; ten seconds unless said. */
  readonly patience?: number;
  /** What the value held instead, for the failure to say. */
  readonly held?: (value: Value) => string;
}

/** How long a wait lasts unless it says. */
const patient = 10_000;

/**
 * `stored`'s value once `stands` holds of it, at once where it already does; fails once its
 * patience is over, saying it waited for `what`.
 */
export function stood<Value>(
  stored: Stored<Value>,
  what: string,
  stands: (value: Value) => boolean,
  { patience = patient, held }: Waited<Value> = {},
): Promise<Value> {
  return new Promise((resolve, reject) => {
    const check = () => {
      if (stands(stored.get())) {
        clearTimeout(timer);
        stop();
        resolve(stored.get());
      }
    };
    const timer = setTimeout(() => {
      stop();
      const instead = held === undefined ? '' : ` Held: ${held(stored.get())}`;
      reject(new Error(`Waited for ${what}, which never stood.${instead}`));
    }, patience);
    const stop = stored.subscribe(check);
    check();
  });
}
