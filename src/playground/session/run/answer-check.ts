/**
 * Whether an answer to an external call fits the call's type, known before it reaches the
 * program (docs/work/playground/design.md §4.1): a person's that doesn't is refused in its form, a
 * module's is a crash. The program would panic on either all the same, having lost its place.
 *
 * - **By the build's own schemas:** the interface holds the JSON Schema of every extern's result
 *   as its codecs read it, with every type it names (definition/formats/interface.ts), so nothing
 *   of the program runs to check, and the check is the one a form derives its fields from.
 * - The schemas are read by the one reader of them (definition/formats/schema-check.ts).
 */

import { decodeJson } from '../../../definition/formats/codec.ts';
import type { ProgramInterface } from '../../../definition/formats/interface.ts';
import { schemaCheck } from '../../../definition/formats/schema-check.ts';
import { memo } from '../../../foundation/structures/memo/index.ts';
import { thrownMessage } from '../../../foundation/structures/thrown.ts';
import type { JsonText } from '../../protocol/json-text.ts';

/** Why a JSON text is no answer to an extern, by the extern's key; undefined where it is one. */
export type AnswerCheck = (key: string, json: JsonText) => string | undefined;

/** The check of answers to the externs `described` declares. */
export function answerCheckOf(described: ProgramInterface): AnswerCheck {
  const checks = new Map<string, ((value: unknown) => string | undefined) | undefined>();
  const checkOf = (key: string) =>
    memo(checks, key, () => {
      const { schema } = described.externs.find((each) => each.key === key)?.result ?? {};
      return schema === undefined ? undefined : schemaCheck(schema, described.types.read);
    });
  return (key, json) => {
    let value: unknown;
    try {
      value = decodeJson(json);
    } catch (error) {
      return `It is no JSON: ${thrownMessage(error)}`;
    }
    return checkOf(key)?.(value);
  };
}
