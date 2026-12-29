/**
 * What a run's failure says (run-failure.ts), as a panic's message reads (§12): a panic
 * its own, the others the language's words, so a host shown only text reads each the same
 * everywhere.
 */

import type { RunFailure } from './run-failure.ts';

/** What a step past its fuel says (§14). */
export const outOfFuelMessage = 'A step ran longer than its budget allows.';

/** What a step that grew its host's heap past what it may says (§14), a panic as any other. */
export const heapOverrunMessage = 'This run keeps more memory than its host allows.';

/** What `failure` says. */
export function failureMessage(failure: RunFailure): string {
  switch (failure.kind) {
    case 'panicked':
      return failure.message;
    case 'refused':
      return `This run can't call '${failure.called}': a build-time run calls no function marked @NotCompileTime and no host's extern.`;
    case 'outOfFuel':
      return outOfFuelMessage;
    default:
      return failure satisfies never;
  }
}
