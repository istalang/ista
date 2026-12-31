/**
 * What a base gives every stand-in so none writes it again (docs/arch/playground-plugins.md): its
 * externs heard as they are asked and as they give, and its state read one reading at a time.
 *
 * - **Heard around the module's own function,** inside whatever binds it: the call a hearing is
 *   told of is the one the module was handed, so `describe` and `hold` know it. One wrapper for a
 *   runner's externs and a test's (testing/recording-base.ts), so a host half tested alone hears
 *   what it hears in a run.
 * - **What a module gave is what it returned,** a promise's value once it has one: an answer given
 *   through the call's resolver is heard when its promise settles, with that promise's value. One
 *   that threw is the runtime's to tell, and is not heard.
 * - **A hearing only adds words,** so what one throws is dropped, asked or settled, around a call
 *   that gives a future or not: the module is called and its answer given as if nothing heard.
 *   Rejected: telling it as the stand-in's failure, which the runner's protocol has no word for;
 *   a state is where a stand-in says what went wrong with it, as with a reading.
 * - Rejected: hearing in the runner's watch of calls, where an answer through a resolver is told.
 *   A test's base has no such watch, and the two would hear by two rules.
 */

import type { HostCall, HostExterns } from '../../../runtime/host/boundary/host-natives.ts';
import type { Hearing } from './stand-in.ts';

/** `externs`, each telling the hearing `hearingOf` gives for its key, as it is asked and as it gave. */
export function heardExterns(
  externs: HostExterns,
  hearingOf: (key: string) => Hearing | undefined,
  now: () => number = () => performance.now(),
): HostExterns {
  return Object.fromEntries(
    Object.entries(externs).map(([key, extern]) => [
      key,
      (...given: unknown[]) => {
        const hearing = hearingOf(key);
        const run = () => (extern as (...passed: unknown[]) => unknown)(...given);
        if (hearing === undefined) {
          return run();
        }
        const heard = { key, arguments: given.slice(0, -1), call: given.at(-1) as HostCall };
        quietly(() => hearing.asked?.(heard));
        const began = now();
        const gave = run();
        const settled = (value: unknown) =>
          quietly(() => hearing.settled?.(heard, value, now() - began));
        if (gave instanceof Promise) {
          gave.then(settled, () => undefined);
        } else {
          settled(gave);
        }
        return gave;
      },
    ]),
  );
}

/** Runs `told`, a hearing's, dropping what it throws. */
function quietly(told: () => void): void {
  try {
    told();
  } catch {
    // A hearing only adds words: see the banner.
  }
}

/**
 * `read` as a base publishes it: what it gives goes to `publish`, one reading at a time, and
 * asked again while one runs it is read once more after, so the last state published is never
 * older than the last asking. A reading that gives `undefined` leaves what was published; one that
 * throws does too, a state being where a stand-in says what it could not read.
 */
export function latestOnly(read: () => unknown, publish: (state: unknown) => void): () => void {
  let isReading = false;
  let isAskedAgain = false;
  const reading = async (): Promise<void> => {
    isReading = true;
    do {
      isAskedAgain = false;
      try {
        // biome-ignore lint/performance/noAwaitInLoops: each reading follows the one before it.
        const state = await read();
        if (state !== undefined) {
          publish(state);
        }
      } catch {
        // Left as it was published: see above.
      }
    } while (isAskedAgain);
    isReading = false;
  };
  return () => {
    if (isReading) {
      isAskedAgain = true;
    } else {
      reading().catch(() => undefined);
    }
  };
}
