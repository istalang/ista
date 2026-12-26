/**
 * The `within` relation with variables (proposal 22, Rules 3 and 7): whether a subject is within a
 * pattern, each variable the pattern holds (`infer V`, `_`, a condition at a nested position) taking
 * the type that makes it so.
 *
 * - A variable takes what its positions give it, each read by its variance as a nested bare type is
 *   (Rule 3): where the pattern gives its part, the subject's part is a lower bound; where it takes
 *   it, an upper bound; where it is invariant, the very type. It settles on that type, else on the
 *   join of its lower bounds, so `infer` binds the part standing at its position, as it is, and one
 *   named at several positions binds to what all of them give (`Pair<infer T, T>` on
 *   `Pair<Int?, Int>` gives `T = Int?`, and `Pair<Int, String>` nothing, as §8.1 joins a
 *   parameter's bounds); else on the meet of its upper bounds.
 * - Then the subject must be within the pattern with every variable settled, which decides every
 *   position holding none by inclusion, as a pattern holding no variable is decided.
 * - A variable already bound stands as what it is bound to: naming it again is a condition on that
 *   type like any other.
 * - A union pattern holding variables keeps §4.6's rule (Rule 7), `exactly`'s (./relations.ts): its
 *   fixed members are among the subject's, the rest bound to the members holding variables
 *   (`infer T | None`); a union subject is within a pattern that is no union member by member, each
 *   giving the variables its parts.
 * - A meet at a position the subject's part must be within is met part by part, each giving the
 *   variables its part holds, so an `and` case binds from the part holding the variable.
 * - Heads that differ fail it; a subject or pattern only an instantiation decides waits, as for
 *   `exactly` (./relations.ts). So does a part holding no variable that isn't within its pattern
 *   while either holds a type parameter, unless a known part of them differs (`standsAt`):
 *   `Box<T>` may yet be a `Box<Int>`, and is never an `Array<Int>`.
 * - A trait's arguments relate as its variance says, against an instantiation the subject meets
 *   (`relatesTraitBound`), so `Iterable<infer T>` binds through what `Array<Int>` meets.
 */

import { meetOfAll } from '../../types/algebra/index.ts';
import { isWithin } from '../../types/conditions/implication.ts';
import {
  pairedFitParts,
  pairedTraitBound,
  patternPairs,
  type TypePair,
} from '../../types/fitting/fit/paired-parts.ts';
import { joinOf } from '../../types/fitting/join.ts';
import { sameNormalForm, sameTypeOf } from '../../types/identity/identity.ts';
import { awaitsInstantiation } from '../../types/parts/knowing.ts';
import { unaliased } from '../../types/parts/spellings.ts';
import { substitute, substituteTraitBound } from '../../types/parts/substitution.ts';
import { openKeysIn } from '../../types/parts/type-parts.ts';
import {
  type Answer,
  everyAnswer,
  noAnswer,
  pendingAnswer,
  someAnswer,
  yesAnswer,
} from '../../types/type/answers.ts';
import { membersOf, type OpenKey, type TraitBound, type Type } from '../../types/type/index.ts';
import { isPrimitive } from '../../types/type/primitives.ts';
import type { TypeRules } from '../../types/type/type-rules.ts';
import { composed, type Variance } from '../../types/type/variance-lattice.ts';
import { bindToError, type Matching, mentionsVariable, variableOf } from './matching.ts';
import { relatesExactly } from './relations.ts';

/**
 * What a variable's positions give it, as the banner says, by the variance of each: a covariant
 * position's part is a lower bound, a contravariant one's an upper bound, an invariant one's the
 * very type.
 */
type Bounds = Record<Variance, Type[]>;

/** Whether `subject` is within `pattern`, its variables bound as the banner says. */
export function relatesWithin(
  matching: Matching,
  written: Type,
  subject: Type,
  rules: TypeRules,
): Answer {
  const pattern = substitute(written, matching.bound, rules);
  if (!mentionsVariable(matching, pattern)) {
    return standsAt('covariant', pattern, subject, rules);
  }
  return relatesPairs(
    matching,
    [{ first: pattern, second: subject, variance: 'covariant' }],
    rules,
  );
}

/**
 * Whether `met`, an instantiation of `written`'s trait, stands where `written` asks, each argument
 * related by the trait's variance, its variables bound as the banner says.
 */
export function relatesTraitBound(
  matching: Matching,
  written: TraitBound,
  met: TraitBound,
  rules: TypeRules,
): Answer {
  const pattern = substituteTraitBound(written, matching.bound, rules);
  const pairs = pairedTraitBound(pattern, met, () => rules.varianceOf(pattern.trait));
  return pairs === undefined ? noAnswer : relatesPairs(matching, pairs, rules);
}

/**
 * Whether each pair's subject part stands where its pattern part asks, at its variance: the bounds
 * its variables take collected, settled and bound, then each pair decided by inclusion.
 */
function relatesPairs(
  matching: Matching,
  pairs: readonly Omit<TypePair, 'role'>[],
  rules: TypeRules,
): Answer {
  const bounds = new Map<OpenKey, Bounds>();
  const relating = { matching, rules, bounds };
  const collected = everyAnswer(pairs, ({ first, second, variance }) =>
    collect(relating, first, second, composed('covariant', variance)),
  );
  if (collected.kind !== 'yes') {
    return collected;
  }
  if (!settledAndBound(matching, bounds)) {
    return noAnswer;
  }
  return everyAnswer(pairs, ({ first, second, variance }) =>
    standsAt(
      composed('covariant', variance),
      substitute(first, matching.bound, rules),
      second,
      rules,
    ),
  );
}

/**
 * Whether `part` stands where `pattern`, holding no variable, asks at a position of `variance`
 * (`holdsAt`): a no between types holding a type parameter is one only where a known part differs
 * (`refusedAt`), since what the others become may yet stand there.
 */
function standsAt(variance: Variance, pattern: Type, part: Type, rules: TypeRules): Answer {
  if (holdsAt(variance, pattern, part, rules)) {
    return yesAnswer;
  }
  // A type holding no type parameter is what it is, a type computed from known ones included.
  return openKeysIn(pattern).length === 0 && openKeysIn(part).length === 0
    ? noAnswer
    : refusedAt(variance, unaliased(pattern), unaliased(part), rules);
}

/**
 * Why `part`, which doesn't stand where `pattern` asks and isn't all known, doesn't: for good where
 * heads differ or a known part does, part by part as the variables' bounds are collected
 * (`collect`); until its types are known otherwise. A union is taken apart only where one side
 * being within the other says how: a subject's members each within the pattern, a subject within
 * one member of a union pattern.
 */
function refusedAt(variance: Variance, pattern: Type, part: Type, rules: TypeRules): Answer {
  const each = (first: Type, second: Type) => standsAt(variance, first, second, rules);
  if (
    awaitsInstantiation(part) ||
    awaitsInstantiation(pattern) ||
    part.kind === 'recursive' ||
    pattern.kind === 'recursive'
  ) {
    return pendingAnswer;
  }
  if (part.kind === 'union' || pattern.kind === 'union') {
    if (variance !== 'covariant') {
      return pendingAnswer;
    }
    return part.kind === 'union'
      ? everyAnswer(part.members, (member) => each(pattern, member))
      : someAnswer(membersOf(pattern), (member) => each(member, part));
  }
  const pairs = patternPairs(pattern, part, (first, second) =>
    pairedFitParts(first, second, rules),
  );
  if (pairs === 'differs') {
    return noAnswer;
  }
  if (pairs === 'waits') {
    return pendingAnswer;
  }
  return everyAnswer(pairs, (pair) =>
    standsAt(composed(variance, pair.variance), pair.first, pair.second, rules),
  );
}

/** Whether `part` stands where `pattern` asks at a position of `variance`, by inclusion. */
function holdsAt(variance: Variance, pattern: Type, part: Type, rules: TypeRules): boolean {
  switch (variance) {
    case 'covariant':
      return isWithin(part, pattern, rules);
    case 'contravariant':
      return isWithin(pattern, part, rules);
    default:
      return sameNormalForm(pattern, part);
  }
}

/** One relating: the question's variables, and the bounds found for them so far. */
interface Relating {
  readonly matching: Matching;
  readonly rules: TypeRules;
  readonly bounds: Map<OpenKey, Bounds>;
}

/**
 * The bounds `pattern`'s variables take from `subject` at a position of `variance` (the banner).
 */
function collect(relating: Relating, written: Type, given: Type, variance: Variance): Answer {
  const { matching } = relating;
  const pattern = unaliased(written);
  const subject = unaliased(given);
  if (!mentionsVariable(matching, pattern)) {
    return yesAnswer;
  }
  if (subject.kind === 'error') {
    bindToError(matching, { patterns: [pattern] });
    return yesAnswer;
  }
  const variable = variableOf(matching, pattern);
  if (variable !== undefined) {
    bound(relating.bounds, variable, variance, subject);
    return yesAnswer;
  }
  // Within a meet is within each part: an `and` of patterns, whose `within`s meet, binds a variable
  // from the part holding it (`Box<infer V> and Box<Int>` is `Box<V & Int>`).
  if (pattern.kind === 'meet' && variance === 'covariant') {
    return everyAnswer(pattern.parts, (part) => collect(relating, part, subject, variance));
  }
  if (awaitsInstantiation(subject) || awaitsInstantiation(pattern)) {
    return sameNormalForm(pattern, subject) ? yesAnswer : pendingAnswer;
  }
  if (subject.kind === 'recursive' || pattern.kind === 'recursive') {
    return matching.unfolding.relate(pattern, subject, yesAnswer, (unfoldedPattern, unfolded) =>
      collect(relating, unfoldedPattern, unfolded, variance),
    );
  }
  if (pattern.kind === 'union') {
    return relatesExactly(matching, pattern, subject);
  }
  if (subject.kind === 'union' && variance === 'covariant') {
    return everyAnswer(subject.members, (member) => collect(relating, pattern, member, variance));
  }
  return collectParts(relating, pattern, subject, variance);
}

/** The bounds collected part by part, where `pattern` and `subject` pair as fitting pairs them. */
function collectParts(
  relating: Relating,
  pattern: Type,
  subject: Type,
  variance: Variance,
): Answer {
  const pairs = patternPairs(pattern, subject, (first, second) =>
    pairedFitParts(first, second, relating.rules),
  );
  if (pairs === 'differs') {
    return noAnswer;
  }
  if (pairs === 'waits') {
    return pendingAnswer;
  }
  return everyAnswer(pairs, (pair) =>
    collect(relating, pair.first, pair.second, composed(variance, pair.variance)),
  );
}

/** `variable` given `type` at a position of `variance`. */
function bound(
  found: Map<OpenKey, Bounds>,
  variable: OpenKey,
  variance: Variance,
  type: Type,
): void {
  let bounds = found.get(variable);
  if (bounds === undefined) {
    bounds = { covariant: [], contravariant: [], invariant: [] };
    found.set(variable, bounds);
  }
  bounds[variance].push(type);
}

/**
 * Binds what the members of a union bound apart, each member's binding a lower bound, as a union
 * subject's members give a variable at a given position; false where one settles on nothing.
 */
export function bindJoined(
  matching: Matching,
  members: readonly ReadonlyMap<OpenKey, Type>[],
): boolean {
  const found = new Map<OpenKey, Bounds>();
  for (const [variable, type] of members.flatMap((each) => [...each])) {
    bound(found, variable, 'covariant', type);
  }
  return settledAndBound(matching, found);
}

/**
 * What each variable settles on, `settledOf`, each bound to it but one a union pattern bound
 * already (`relatesExactly`), which the check after it then holds to; false, binding nothing, where
 * one settles on nothing.
 */
function settledAndBound(matching: Matching, bounds: ReadonlyMap<OpenKey, Bounds>): boolean {
  const settled = settledOf(bounds, matching);
  for (const [variable, type] of settled ?? []) {
    if (!matching.bound.has(variable)) {
      matching.bound.set(variable, type);
    }
  }
  return settled !== undefined;
}

/** What each variable settles on (the banner); undefined where one settles on nothing. */
function settledOf(
  bounds: ReadonlyMap<OpenKey, Bounds>,
  matching: Matching,
): ReadonlyMap<OpenKey, Type> | undefined {
  const settled = new Map<OpenKey, Type>();
  for (const [variable, each] of bounds) {
    const type = settledType(each, matching);
    if (type === undefined) {
      return undefined;
    }
    settled.set(variable, type);
  }
  return settled;
}

/**
 * What one variable's bounds settle on: its exact type, else the join of its lower bounds (§8.1,
 * the one join a parameter's bounds take, building no union but `None`'s), else the meet of its
 * upper bounds; undefined where two exact types differ or the lower bounds have no join.
 */
function settledType(bounds: Bounds, matching: Matching): Type | undefined {
  const { covariant: lower, contravariant: upper, invariant: exact } = bounds;
  const { fitting, typeRules } = matching.asking.checker;
  if (exact.length > 0) {
    return sameTypeOf(exact);
  }
  if (lower.length > 0) {
    // `Never` joins anything, so bounds all `Never` settle on it. Not `joinOf`'s rule: it joins
    // the values producers give, and its other callers read producers giving none as no join.
    return lower.every((type) => isPrimitive(type, 'Never'))
      ? lower[0]
      : joinOf(
          lower.map((type) => ({ type })),
          fitting,
        );
  }
  return meetOfAll(upper, typeRules);
}
