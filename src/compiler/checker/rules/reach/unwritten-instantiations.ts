/**
 * The instantiations a body makes that no call resolves (§8.1), noted for its module once the body
 * is complete, so what a generic function asks of each instantiation is judged for them as for a
 * written call's (constructs/declarations/noted-checks/), where they are made:
 *
 * - **a fields function**, where a literal leaves a field of a generic struct to its default
 *   (§5.2): the default's code runs at the literal's type arguments;
 * - **the witnesses a value carries into an `any`** (§8.3), where the value is put in: a call
 *   through the `any` runs them at the value's type arguments, wherever it is made.
 *
 * A resolved call notes its own instantiation where it is resolved (contexts/use-site.ts); these
 * two have no resolution to note them, only the completed body's records. A value of a type not
 * known yet carries witnesses its function's callers name (`callsPutIn`), and they note them.
 */

import { isFieldsFunction } from '../../../syntax/declarations/field-defaults.ts';
import type { CheckedModule } from '../../contexts/context.ts';
import { useSite } from '../../contexts/use-site.ts';
import type { CheckedBody } from '../../surface/body/checked-body.ts';
import { conversionsPutBy } from '../../types/fitting/any-conversions.ts';
import { substitutionFor } from '../../types/parts/substitution-building.ts';
import { callsPutIn } from './carried-witnesses.ts';

/** Notes the instantiations `body`, complete, makes without a call resolving them (the banner). */
export function noteUnwrittenInstantiations(
  { checker, module }: CheckedModule,
  body: CheckedBody,
): void {
  const defaults = body
    .madeCalls()
    .flatMap(({ site, call }) =>
      call.kind === 'function' && isFieldsFunction(call.function) ? [{ site, call }] : [],
    );
  const carried = conversionsPutBy(checker, body).flatMap(({ site, conversion }) =>
    (callsPutIn(checker, conversion) ?? []).map((call) => ({ site, call })),
  );
  for (const { site, call } of [...defaults, ...carried]) {
    useSite(checker, module, site.span).instantiates(
      call.function,
      substitutionFor(call.function.typeParameters, call.typeArguments),
      call.witnesses,
    );
  }
}
