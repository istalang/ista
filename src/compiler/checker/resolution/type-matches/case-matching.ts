/**
 * A type `match` use's cases matched against its subject (§4.6): its declaration's parameters given
 * their arguments, each type in a pattern or a case rebuilt by the rules, so every use of a type
 * `match` in it reduces as far as it allows.
 *
 * A case a subject holding a type parameter doesn't meet now is skipped only where no instantiation
 * could make it meet (`staysUnmet`): the relations answer from the subject's form as it is, each on
 * its own path (a type, a shape, a trait, a variable named twice), so the one question "may this
 * yet match" is asked here, of every path alike, and a case it can't rule out leaves the use
 * unreduced (§4.6, §8.1).
 */

import type { CheckerContext } from '../../contexts/context.ts';
import type { Asking } from '../../contexts/goals.ts';
import { searchSite } from '../../contexts/use-site.ts';
import { conditionTypesMapped, variablesOf } from '../../types/conditions/condition/index.ts';
import { isWithin } from '../../types/conditions/implication.ts';
import { conditionsWithin } from '../../types/conditions/reading/entry-rows.ts';
import { admitsUnion } from '../../types/conditions/reading/guarantees.ts';
import { typesNamedBy } from '../../types/conditions/reading/named-types.ts';
import { pairedFitParts, patternPairs } from '../../types/fitting/fit/paired-parts.ts';
import { awaitsInstantiation } from '../../types/parts/knowing.ts';
import { unaliased } from '../../types/parts/spellings.ts';
import { type Substitution, substitute } from '../../types/parts/substitution.ts';
import { mapChildren, mentionsAnyOf, openKeysIn } from '../../types/parts/type-parts.ts';
import { isNo, mayHold, pendingAnswer } from '../../types/type/answers.ts';
import type { Condition } from '../../types/type/conditions/conditions.ts';
import {
  type OpenKey,
  openKeyOf,
  standingTypeParameterOf,
  type Type,
} from '../../types/type/index.ts';
import type { TypeRules } from '../../types/type/type-rules.ts';
import type { CaseForm, TypeMatchForm } from '../../types/written/matches/type-match.ts';
import { silentAsking } from '../conformance/conformance.ts';
import { type Met, meets } from '../meets/index.ts';

/** A use's type match, its parameters' arguments, and the subject they give it. */
export interface MatchInstance {
  readonly form: TypeMatchForm;
  readonly substitution: Substitution;
  readonly subject: Type;
}

/**
 * Whether `subject`, matched whole, meets `form`'s pattern (proposal 22, Rule 7), with its
 * declaration's parameters given their arguments, each type in it rebuilt as `instantiated` does.
 */
export function caseMet(
  checker: CheckerContext,
  subject: Type,
  { pattern }: CaseForm,
  substitution: Substitution,
): Met {
  const instance = conditionTypesMapped(
    pattern,
    (type) => instantiated(checker, type, substitution),
    checker.typeRules,
  );
  const asking = silentAsking(searchSite(checker));
  const met = meets(subject, instance, asking);
  const open = [subject, ...substitution.values()].some((type) => openKeysIn(type).length > 0);
  // The one gate of "a generic body takes no case its instantiation does not" for a case skipped:
  // every relation answers "no" from the subject's form now, which a type parameter may change.
  return isNo(met) && open && !staysUnmet(checker, instance, subject, asking)
    ? { ...pendingAnswer, shortfall: met.shortfall }
    : met;
}

/**
 * Whether no instantiation of the type parameters `subject` and `condition` hold makes the subject
 * meet it: each alternative names a type the subject is within, or is, and the two differ by a
 * head no type parameter stands at, or by a part holding none that misses what its variable must
 * meet (`typesApart`). A shape, or one member of a union, decides nothing here, so such a case waits for
 * the instantiation, which is safe.
 */
function staysUnmet(
  checker: CheckerContext,
  condition: Condition,
  subject: Type,
  asking: Asking,
): boolean {
  const variables = new Map(
    conditionsWithin(condition)
      .flatMap(variablesOf)
      .map((each) => [each.variable, each.condition] as const),
  );
  const apart: Apart = { rules: checker.typeRules, variables, asking };
  return condition.alternatives.every((alternative) =>
    [alternative.exactly, 'within' in alternative ? alternative.within : undefined].some(
      (named) => named !== undefined && typesApart(apart, named, subject),
    ),
  );
}

/**
 * What telling two types apart reads: the rules, and the variables the pattern's case finds, each
 * with what it must meet, asked through `asking`.
 */
interface Apart {
  readonly rules: TypeRules;
  readonly variables: ReadonlyMap<OpenKey, Condition>;
  readonly asking: Asking;
}

/**
 * Whether `given` is never within `written`, nor `written` within it, whatever the types not known
 * yet in them become: two known types are asked; of two holding one, their heads differ, or two
 * parts paired by head are apart. A union subject may gain, lose or merge
 * members (§4.2), so it is apart from nothing. A union pattern holding a variable keeps its fixed
 * members among the subject's (§4.6), so one of them apart from a subject that is no union is
 * enough; one holding none is apart where every member is.
 */
function typesApart(apart: Apart, written: Type, given: Type): boolean {
  const pattern = unaliased(written);
  const subject = unaliased(given);
  const variable = openKeyOf(pattern);
  const own = variable === undefined ? undefined : apart.variables.get(variable);
  if (own !== undefined) {
    // A variable takes any part but one known to miss what the variable itself must meet.
    return (
      openKeysIn(subject).length === 0 &&
      !typesNamedBy(own).some((type) => mentionsAnyOf(type, apart.variables)) &&
      !mayHold(meets(subject, own, apart.asking), 'holds')
    );
  }
  // Two known types are asked, never told apart by head: one may be within another of another
  // head (`"a"` in `String`, a struct in an `any` type), either way, the walk carrying no variance.
  if ([pattern, subject].every((type) => openKeysIn(type).length === 0)) {
    return !(isWithin(subject, pattern, apart.rules) || isWithin(pattern, subject, apart.rules));
  }
  const waits = (type: Type) => awaitsInstantiation(type) || type.kind === 'recursive';
  // What a type holding a type parameter meets an `any` type with depends on the instantiation,
  // whichever side the `any` type stands on: the walk carries no variance.
  const open = (type: Type) => waits(type) || type.kind === 'any';
  if (open(pattern) || open(subject) || subject.kind === 'union') {
    return false;
  }
  if (pattern.kind === 'union') {
    const fixed = (member: Type) => !mentionsAnyOf(member, apart.variables);
    return mentionsAnyOf(pattern, apart.variables)
      ? pattern.members.some((member) => fixed(member) && typesApart(apart, member, subject))
      : pattern.members.every((member) => typesApart(apart, member, subject));
  }
  const pairs = patternPairs(pattern, subject, (first, second) =>
    pairedFitParts(first, second, apart.rules),
  );
  if (typeof pairs === 'string') {
    return pairs === 'differs';
  }
  return pairs.some(({ first, second }) => typesApart(apart, first, second));
}

/**
 * `type` with `substitution` applied, every use of a type `match` in it reduced as far as it
 * allows: a case's type and patterns resolve with the uses in them unreduced
 * (types/written/matches/type-match.ts), so with nothing to substitute it is still built again by
 * the rules at every level, each computed type reduced as far as its parts allow.
 */
export function instantiated(
  checker: CheckerContext,
  type: Type,
  substitution: Substitution,
): Type {
  const rules = checker.typeRules;
  const rebuilt = (part: Type): Type => mapChildren(part, rebuilt, rules);
  return substitution.size === 0 ? rebuilt(type) : substitute(type, substitution, rules);
}

/**
 * Whether `type`, not known yet, may become a union, which would distribute (§4.6): any type
 * parameter or computed type may, but one member of a union (`K in U`, a mapped key), a pack, and a
 * type its condition makes one member or a struct (`admitsUnion`).
 */
export function mayBecomeUnion(checker: CheckerContext, type: Type): boolean {
  if (type.kind === 'mapped') {
    return false;
  }
  if (type.kind !== 'parameter' && type.kind !== 'variable') {
    return true;
  }
  const declaration = standingTypeParameterOf(type);
  if (type.memberOf !== undefined || declaration === undefined) {
    return type.memberOf === undefined;
  }
  return !declaration.isPack && admitsUnion(checker.conditionOf(declaration));
}
