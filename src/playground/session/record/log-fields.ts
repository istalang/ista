/**
 * The fields of a line logged, read off the record (docs/arch/playground.md, The record).
 *
 * - **A log's fields reach a host as JSON** (`log.write` takes JSON, so a test may mock it), where
 *   a `Decimal` and a time are texts like any other. The record holds the values themselves: the
 *   person's `log.info(…)` is a call it tells with what it was given.
 * - **What it was given is not what it logged:** a type may write its JSON its own way. These say
 *   only what a text of the line's JSON is, and whoever writes the line reads them so
 *   (playground/panels/logs/fields-logged.ts).
 * - **That call is the outermost of the log module's still running** as the line was written: the
 *   one the program wrote, whatever the module calls of its own under it. The module's functions
 *   take the message, then the fields (log.ista).
 * - None where the record holds no such call (dropped, or `write` called with JSON made
 *   elsewhere): the line is shown from its JSON.
 */

import { stdModulePath } from '../../../foundation/language/well-known/std-paths.ts';
import type { RecordedField, RecordedValue } from '../../protocol/record/record-protocol.ts';
import type { FrameHeld } from '../../record/calls-held.ts';
import { type Reading, readValue } from './shown-values.ts';

const logModule = stdModulePath('log');

/** The named parts of `value`: a struct's fields, a map's entries by their texts; none of any other. */
function partsOf(value: RecordedValue): readonly RecordedField[] | undefined {
  if (typeof value !== 'object' || value === null) {
    return undefined;
  }
  if (value.kind === 'struct') {
    return value.fields;
  }
  if (value.kind !== 'map') {
    return undefined;
  }
  const fields = value.entries.flatMap(([key, held]) =>
    typeof key === 'string' ? [{ name: key, value: held }] : [],
  );
  // A map cut short, or keyed by other than texts, says less than the line's JSON.
  return fields.length === value.size ? fields : undefined;
}

/** What the line logged where the calls stand as `stack`, innermost first, was given as fields. */
export function fieldsLogged(
  stack: readonly FrameHeld[],
  reading: Reading,
): readonly RecordedField[] | undefined {
  const { names } = reading;
  const written = stack.findLast(({ function: called }) => {
    const module = names.functionModules[called];
    return module !== undefined && names.modules[module] === logModule;
  });
  const fields = written?.inputs?.[1];
  return fields === undefined ? undefined : partsOf(readValue(fields, reading));
}
