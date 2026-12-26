/**
 * A call of the prelude's `annotation` or `annotations` computed at compile time (§5.1, §5.5): a
 * value its type arguments decide, so a constant holds it as it holds a literal, the one lowering
 * writes into code (`annotationForm`, `annotationsRead`), its types substituted as written, as a
 * constant's are before lowering lays them out. Its type arguments are made concrete as the body
 * computing it makes them (a field default's instance); one left open needs an instantiation
 * compile time doesn't make, so the call is refused. Each annotation `annotations` reads is
 * converted into the type asked for as the walk converts any value (forms.ts), so one whose
 * conversion only the runtime makes refuses the call.
 */

import type { Call } from '../../../syntax/expressions/calls/index.ts';
import {
  annotationForm,
  annotationQueryOf,
  annotationsRead,
  askedTypes,
  concreteQuery,
} from '../../surface/declared/annotations/annotation-answers.ts';
import type { ConstantForm } from '../../surface/declared/constants/constant-form.ts';
import { substitute } from '../../types/parts/substitution.ts';
import { openKeysIn } from '../../types/parts/type-parts.ts';
import { computed, fittedBy, type Outcome, refused, unknown } from './forms.ts';
import type { ComputationScope } from './scope.ts';

/** What compile time makes of `node` when it calls `annotation`; undefined for any other call. */
export function annotationCall(scope: ComputationScope, node: Call): Outcome | undefined {
  const { body, checker } = scope;
  const call = body.resolved.get(node);
  const asked = call === undefined ? undefined : annotationQueryOf(checker, call);
  if (asked === undefined) {
    return undefined;
  }
  const query = concreteQuery(asked, body.concrete);
  const optional = body.typeOf(node);
  if (askedTypes(query).some((type) => openKeysIn(type).length > 0)) {
    return refused(node);
  }
  // An error type is reported where it arose, so the walk never computes the call.
  if (optional === undefined) {
    return unknown;
  }
  const readers = {
    checker,
    fieldsOf: (type) => checker.fieldsOf(type),
    concreteIn: (substitution, type) => substitute(type, substitution, checker.typeRules),
  } satisfies Parameters<typeof annotationForm>[0];
  if (query.read === 'one') {
    return computed(annotationForm(readers, query, body.concrete(optional)));
  }
  const elements: ConstantForm[] = [];
  for (const { form, type } of annotationsRead(readers, query)) {
    const fit = checker.fitOf(type, query.asked);
    const element = fit && fittedBy(form, [{ from: type, to: query.asked, fit }], checker);
    if (element === undefined) {
      return refused(node);
    }
    elements.push(element);
  }
  return computed({ kind: 'array', elements });
}
