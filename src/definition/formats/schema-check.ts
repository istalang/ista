/**
 * Whether a value meets a JSON Schema of a program's interface (interface.ts), read by zod's JSON
 * Schema reader. One reader: for a host checking what it is about to give a program (a
 * playground's answers), and for the tests holding the schemas to the codecs they describe.
 *
 * - **An integer of any size meets an integer schema.** zod's integer is a safe one, and an
 *   integer past a double's range is a `BigInt` here; the schemas bound no integer's size, so a
 *   wider one is checked as the widest safe one is. The schema's own numbers are read likewise.
 */

import { z } from 'zod';
import type { JsonValue, ProgramInterface } from './interface.ts';

/** `value` as zod reads JSON: every integer a safe one. */
function plain(value: unknown): unknown {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value, safe));
}

function safe(_key: string, value: unknown): unknown {
  if (typeof value !== 'bigint' && !Number.isInteger(value)) {
    return value;
  }
  const number = Number(value);
  return Math.sign(number) * Math.min(Math.abs(number), Number.MAX_SAFE_INTEGER);
}

/**
 * The check of values against `schema`, its `$ref`s resolved in the named types `types`: why a
 * value doesn't meet it, in words, or undefined where it does.
 */
export function schemaCheck(
  schema: JsonValue,
  types: ProgramInterface['types']['read' | 'write'],
): (value: unknown) => string | undefined {
  // A schema that is no object says nothing of its values, as the empty one.
  const stated = typeof schema === 'object' && schema !== null && !Array.isArray(schema);
  const whole = { ...(stated ? schema : {}), $defs: types };
  const read = z.fromJSONSchema(plain(whole) as Parameters<typeof z.fromJSONSchema>[0]);
  return (value) => {
    const checked = read.safeParse(plain(value));
    return checked.success ? undefined : z.prettifyError(checked.error);
  };
}
