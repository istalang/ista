/**
 * Whether what the program is given from outside fits what it takes, known before it reaches the
 * program (docs/work/playground/design.md §4.1, §4.2): an answer to an external call, and the
 * arguments of a start or of a call into a context.
 *
 * - **An answer is checked by the session** before it is held (session/run/calls.ts): a person's
 *   that doesn't fit is refused in its form, a module's is a crash. The program would panic on
 *   either all the same, having lost its place.
 * - **A call's arguments are checked by the runner** as it takes the turn (runner/runner.ts), a
 *   page's and a stand-in's alike, so the one call is refused, with why. Unchecked, the context's
 *   own codecs refuse them once it runs, deep in its segment, where the refusal is nobody's answer
 *   and ends the runner with every run it holds (docs/work/playground/debts.md). A start's need no
 *   check here: its codecs refuse them as it is made, which fails that start alone.
 *
 * - **By the build's own schemas:** the interface holds the JSON Schema of every extern's result
 *   and every start's parameters as its codecs read them, with every type they name
 *   (definition/formats/interface.ts), so nothing of the program runs to check, and the check is
 *   the one a form derives its fields from.
 * - The schemas are read by the one reader of them (definition/formats/schema-check.ts).
 * - A function the interface doesn't list is not checked here: whoever takes it refuses it by name.
 */

import { decodeJson } from '../../definition/formats/codec.ts';
import type { JsonValue, ProgramInterface } from '../../definition/formats/interface.ts';
import { schemaCheck } from '../../definition/formats/schema-check.ts';
import { memo } from '../../foundation/structures/memo/index.ts';
import { thrownMessage } from '../../foundation/structures/thrown.ts';
import type { JsonText } from '../protocol/json-text.ts';

/** Why a JSON text doesn't fit what the declaration keyed `key` takes; undefined where it does. */
type InputCheck = (key: string, json: JsonText) => string | undefined;

export interface InputChecks {
  /** Of an answer to the extern `key`. */
  readonly answer: InputCheck;
  /** Of the arguments, a JSON array, a call into a context gives the function `key`. */
  readonly arguments: InputCheck;
}

type Read = { readonly value: unknown } | { readonly why: string };

function read(json: JsonText): Read {
  try {
    return { value: decodeJson(json) };
  } catch (error) {
    return { why: `It is no JSON: ${thrownMessage(error)}` };
  }
}

const checks = new WeakMap<ProgramInterface, InputChecks>();

/** The checks of what the program `described` is given, kept with its interface. */
export function inputChecksOf(described: ProgramInterface): InputChecks {
  return memo(checks, described, () => {
    const schemas = new Map<JsonValue, (value: unknown) => string | undefined>();
    const fits = (schema: JsonValue, value: unknown) =>
      memo(schemas, schema, () => schemaCheck(schema, described.types.read))(value);
    return {
      answer(key, json) {
        const given = read(json);
        if ('why' in given) {
          return given.why;
        }
        const { schema } = described.externs.find((each) => each.key === key)?.result ?? {};
        return schema === undefined ? undefined : fits(schema, given.value);
      },
      arguments(key, json) {
        const given = read(json);
        if ('why' in given) {
          return given.why;
        }
        const { parameters } = described.starts.find((each) => each.key === key) ?? {};
        if (parameters === undefined) {
          return;
        }
        const passed = given.value;
        if (!Array.isArray(passed) || passed.length !== parameters.length) {
          return `${key} takes ${parameters.length} arguments, as a JSON array of them.`;
        }
        const unfit = parameters
          .map(({ name, schema }, index) => ({ name, why: fits(schema, passed[index]) }))
          .find(({ why }) => why !== undefined);
        return unfit && `${unfit.name}: ${unfit.why}`;
      },
    };
  });
}
