/**
 * The expected type's advice where it disagrees with a result of its own declaration (§8.1): taken
 * apart, one type argument at a time.
 *
 * Fitting the expected type is every type argument fitting its place, so where one disagrees the
 * others are still what the expected type says of them: `Err("x")` expected as a
 * `Result<Int, Error>` is a `Result<Int, String>`, which is what doesn't fit (5001). Advising
 * nothing, as for any two types disagreeing whole, left `T` for nobody to give, and the report
 * asked for a type argument (5100) where the argument was the mistake. Each pair goes through the
 * system's one way of fitting a result into what is expected of it, so variance and conversion are
 * its own; rejected: bounding the arguments here by their declared variance, a second reading of it.
 */

import { sameNominal } from '../../fitting/expected/index.ts';
import { nominalType, type Type } from '../../type/index.ts';

/**
 * Advises `result` by `expected` through `constrain`, the system's fitting of one into the other:
 * whole, else apart at each type argument (`advisedApart`).
 */
export function advised(
  result: Type,
  expected: Type,
  constrain: (found: Type, expected: Type) => boolean,
): void {
  if (!constrain(result, expected)) {
    for (const [apart, asked] of advisedApart(result, expected)) {
      constrain(apart, asked);
    }
  }
}

/**
 * `result`, of the declaration `expected` asks for, once per type argument: that argument its own,
 * the others the expected type's, beside the type each is held to; nothing for any other pair.
 */
function advisedApart(result: Type, expected: Type): readonly (readonly [Type, Type])[] {
  const asked =
    result.kind === 'nominal' ? sameNominal(expected, result.entity.declaration) : undefined;
  if (result.kind !== 'nominal' || asked === undefined || result.arguments.length < 2) {
    return [];
  }
  return result.arguments.map((own, at) => {
    const typeArguments = asked.arguments.map((other, index) => (index === at ? own : other));
    return [nominalType(result.entity, typeArguments), asked] as const;
  });
}
