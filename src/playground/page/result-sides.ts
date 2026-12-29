/**
 * The two sides of a `Result` a program takes from outside (docs/work/playground/design.md §4.1):
 * a held call returning one is answered with a value or with the failure its type expects, so a
 * form needs each side's schema, and a page must not learn the std's names to find them.
 *
 * Read off the interface's own schema of the type through its one reader (`shapeOf`), by the
 * language's own names of the result and its variants, so nothing here spells them again.
 */

import type { JsonValue, ProgramInterface } from '../../definition/formats/interface.ts';
import { shapeOf } from '../../definition/formats/interface-shape.ts';
import type { KeyType } from '../../definition/keys/extern-key.ts';
import { keyTypeText } from '../../definition/keys/extern-key.ts';
import { qualifiedName, wellKnown } from '../../foundation/language/well-known/index.ts';
import { stdModulePath } from '../../foundation/language/well-known/std-paths.ts';
import { resultVariants, variantTagKey } from '../../foundation/language/well-known/variants.ts';

/** The schema of what each side of a result holds: an `Ok`'s value, an `Err`'s error. */
export interface ResultSides {
  readonly value: JsonValue;
  readonly error: JsonValue;
}

const resultName = qualifiedName({
  module: stdModulePath(wellKnown.result.role),
  name: wellKnown.result.name,
});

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
  const shape = shapeOf({ schema: types[keyTypeText(type)] ?? {}, types });
  const side = (variant: string, field: string): JsonValue =>
    (shape.kind === 'enum' ? shape.variants : [])
      .find(({ name }) => name === variant)
      ?.fields.find(({ name }) => name === field)?.schema ?? {};
  return { value: side(resultVariants.ok, 'value'), error: side(resultVariants.err, 'error') };
}

/** The JSON of a result's failure holding `error`: what answers a call with the failure it expects. */
export function failureOf(error: JsonValue): JsonValue {
  return { [variantTagKey]: resultVariants.err, error };
}

/** The JSON of a result's success holding `value`. */
export function successOf(value: JsonValue): JsonValue {
  return { [variantTagKey]: resultVariants.ok, value };
}
