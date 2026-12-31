/** An observer hearing only what a test listens for, the rest of a run told to nobody. */

import type { RunObserver } from './observer.ts';

export function hearing(listened: Partial<RunObserver>): RunObserver {
  return {
    committed: () => undefined,
    waiting: () => undefined,
    served: () => undefined,
    delegated: () => undefined,
    recording: () => undefined,
    ...listened,
  };
}
