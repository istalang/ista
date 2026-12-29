/**
 * The two sides of a `Result` a program takes from outside (docs/work/playground/design.md §4.1):
 * a held call returning one is answered with a value or with the failure its type expects, so a
 * form needs each side's schema, and a page must not learn the std's names to find them.
 *
 * Read off the interface's own schema of the type (an enum's `oneOf`, each variant tagged), by the
 * language's own names of the result and its variants, so nothing here spells them again.
 */

import type { JsonValue, ProgramInterface } from '../../definition/formats/interface.ts';
import type { KeyType } from '../../definition/keys/extern-key.ts';
import { keyTypeText } from '../../definition/keys/extern-key.ts';
import { qualifiedName, wellKnown } from '../../foundation/language/well-known/index.ts';
import { stdModulePath } from '../../foundation/language/well-known/std-paths.ts';
import { resultVariants } from '../../foundation/language/well-known/variants.ts';

/** The schema of what each side of a result holds: an `Ok`'s value, an `Err`'s error. */
export interface ResultSides {
  readonly value: JsonValue;
  readonly error: JsonValue;
}

const resultName = qualifiedName({
  module: stdModulePath(wellKnown.result.role),
  name: wellKnown.result.name,
});

/** The key of a variant's tag in an enum's JSON (§17.4). */
const variantTag = '_type';

/** The variant tagged `name` among `variants`: the schema of its one field `field`. */
function sideOf(variants: readonly JsonValue[], name: string, field: string): JsonValue {
  for (const variant of variants) {
    const { properties } = variant as { readonly properties?: Readonly<Record<string, JsonValue>> };
    const tag = properties?.[variantTag] as { readonly const?: JsonValue } | undefined;
    if (tag?.const === name && properties?.[field] !== undefined) {
      return properties[field];
    }
  }
  return {};
}

/**
 * The sides of `type` as `types` (one direction of an interface's) describes it; undefined where
 * it is no `Result`.
 */
export function resultSidesOf(
  type: KeyType,
  types: ProgramInterface['types']['read' | 'write'],
): ResultSides | undefined {
  if (type.kind !== 'named' || type.name !== resultName) {
    return undefined;
  }
  const { oneOf = [] } = (types[keyTypeText(type)] ?? {}) as { readonly oneOf?: JsonValue[] };
  return {
    value: sideOf(oneOf, resultVariants.ok, 'value'),
    error: sideOf(oneOf, resultVariants.err, 'error'),
  };
}

/** The JSON of a result's failure holding `error`: what answers a call with the failure it expects. */
export function failureOf(error: JsonValue): JsonValue {
  return { [variantTag]: resultVariants.err, error };
}

/** The JSON of a result's success holding `value`. */
export function successOf(value: JsonValue): JsonValue {
  return { [variantTag]: resultVariants.ok, value };
}
