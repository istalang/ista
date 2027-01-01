/**
 * What the futures among a stretch of a stream's record are of (docs/arch/playground.md,
 * Stepping): a step into goes to the context or job its stand holds the future of, and a call
 * that makes one says so nowhere but in the values it passes on. An async call's own return is
 * the end of its body, long after it gave its future back, so the call's end tells nothing.
 *
 * Read off what the steps were given, changed and returned, as deep as the record kept them.
 * The step that held a future first is the one that made what it is of, or was handed it: a
 * later one only passes it on (a loop's array of them, an `await` lines after).
 */

import type { Awaited } from '../../protocol/awaited.ts';
import type { RecordedStep, RecordedValue } from '../../protocol/record/record-protocol.ts';

/** What the futures held anywhere in `value` are of, in the order written. */
function* futuresOf(value: RecordedValue): Generator<Awaited> {
  if (typeof value !== 'object' || value === null || !('kind' in value)) {
    return;
  }
  switch (value.kind) {
    case 'future':
      if (value.of !== undefined) {
        yield value.of;
      }
      return;
    case 'array':
    case 'tuple':
      for (const item of value.items) {
        yield* futuresOf(item);
      }
      return;
    case 'map':
      for (const entry of value.entries) {
        yield* futuresOf(entry[0]);
        yield* futuresOf(entry[1]);
      }
      return;
    case 'struct':
    case 'variant':
      for (const field of value.fields) {
        yield* futuresOf(field.value);
      }
      return;
    case 'shared':
      yield* futuresOf(value.value);
      return;
    default:
  }
}

/** The values `step` says: what its call was given, its statement changed, its return gave. */
function valuesOf(step: RecordedStep): readonly RecordedValue[] {
  if (step.kind === 'call') {
    return step.inputs ?? [];
  }
  if (step.kind === 'statement') {
    return step.changed.map((field) => field.value);
  }
  return step.kind === 'return' ? [step.value] : [];
}

/** What the futures `steps` hold are of, in the order the steps say them. */
export const futuresIn = (steps: readonly RecordedStep[]): readonly Awaited[] =>
  steps.flatMap((step) => valuesOf(step).flatMap((value) => [...futuresOf(value)]));

/** What a future of a context or of a job is of, as one name; none for a future of anything else. */
export function begunKey(of: Awaited): string | undefined {
  if (of.kind === 'instance') {
    return `instance:${of.instance}`;
  }
  return of.kind === 'job' && of.job !== undefined
    ? `job:${of.job.context}:${of.job.number}`
    : undefined;
}
