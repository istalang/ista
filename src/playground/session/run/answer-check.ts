/**
 * Whether an answer to an external call fits the call's type, known before it reaches the
 * program (docs/work/playground/design.md §4.1): a person's that doesn't is refused in its form, a
 * module's is a crash. The program would panic on either all the same, having lost its place.
 *
 * - **By the build's own schemas:** the interface holds the JSON Schema of every extern's result
 *   as its codecs read it, with every type it names (definition/formats/interface.ts), so nothing
 *   of the program runs to check, and the check is the one a form derives its fields from.
 * - The schemas are read by zod, which validates what `JSON.parse` gives: a whole number past a
 *   double's range is checked as the nearest double, which is a whole number as well.
 */

import { z } from 'zod';
import { decodeJson } from '../../../definition/formats/codec.ts';
import type { ProgramInterface } from '../../../definition/formats/interface.ts';
import { memo } from '../../../foundation/structures/memo/index.ts';
import type { JsonText } from '../../protocol/json-text.ts';

/** Why a JSON text is no answer to an extern, by the extern's key; undefined where it is one. */
export type AnswerCheck = (key: string, json: JsonText) => string | undefined;

/** `value` with each bigint as the nearest number, which is how a schema's validator reads one. */
function asParsed(value: unknown): unknown {
  if (typeof value === 'bigint') {
    return Number(value);
  }
  if (Array.isArray(value)) {
    return value.map(asParsed);
  }
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, each]) => [key, asParsed(each)]));
  }
  return value;
}

/** The check of answers to the externs `described` declares. */
export function answerCheckOf(described: ProgramInterface): AnswerCheck {
  const schemas = new Map<string, z.ZodType | undefined>();
  const schemaOf = (key: string) =>
    memo(schemas, key, () => {
      const extern = described.externs.find((each) => each.key === key);
      const { schema } = extern?.result ?? {};
      if (schema === undefined) {
        return;
      }
      const whole =
        schema !== null && typeof schema === 'object' && !Array.isArray(schema)
          ? { ...schema, $defs: described.types.read }
          : schema;
      return z.fromJSONSchema(asParsed(whole) as Parameters<typeof z.fromJSONSchema>[0]);
    });
  return (key, json) => {
    let value: unknown;
    try {
      value = decodeJson(json);
    } catch (error) {
      return `It is no JSON: ${error instanceof Error ? error.message : String(error)}`;
    }
    const checked = schemaOf(key)?.safeParse(asParsed(value));
    return checked === undefined || checked.success ? undefined : z.prettifyError(checked.error);
  };
}
