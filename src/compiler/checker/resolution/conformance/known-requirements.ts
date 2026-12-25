/**
 * The functions the trait bounds a type is known by require (§8.1, §8.3;
 * ../../types/traits/conditions/known.ts). On a type parameter or an `any` type each is numbered
 * by trait bound and function (`TraitBoundRequirement`); on a computed type it is the trait as `any`
 * takes it, its witness chosen once an instantiation makes the type known (`ComputedRequirement`);
 * on a meet, as a union's member meets it (`MembersRequirement`). A meet is read as itself, not
 * through `askGuaranteed`: its requirement's origin is the meet, whose instance chooses the
 * witness.
 */

import type { TypeBinder } from '../../../syntax/declarations/binders.ts';
import type { FunctionDeclaration } from '../../../syntax/declarations/functions.ts';
import type { CheckerContext } from '../../contexts/context.ts';
import { type Failure, isFailure } from '../../contexts/goals.ts';
import type { Witness } from '../../surface/calls/resolved-call.ts';
import { traitBoundFits } from '../../types/fitting/fit/index.ts';
import { traitAsAny } from '../../types/parts/substitution.ts';
import { knownTraitsOf } from '../../types/traits/conditions/known.ts';
import { type Requirement, traitBoundSubstitution } from '../../types/traits/trait-bounds/index.ts';
import { requiredFunctionsOf } from '../../types/traits/trait-record.ts';
import type { ComputedType } from '../../types/type/computed/computed-types.ts';
import {
  type AnyType,
  type MeetType,
  parameterType,
  type TraitBound,
  type Type,
} from '../../types/type/index.ts';
import { lacks, type Meeting } from './witnesses/meetings.ts';
import type { Search } from './witnesses/search.ts';

/**
 * Every function the trait bounds on `on` require: on a type parameter, on an `any` type, where
 * each is the function its value's own type meets it with (§8.3), or on a type computed from
 * types not known yet or a meet of one, each the function the type an instance makes it meets it
 * with.
 */
export function requirementsOn(
  checker: CheckerContext,
  on: TypeBinder | AnyType | ComputedType | MeetType,
): readonly Requirement[] {
  const type = on.kind === 'TypeBinder' ? parameterType(on) : on;
  return knownTraitsOf(checker, type).flatMap((traitBound) => {
    if (on.kind === 'TypeBinder' || on.kind === 'any') {
      return traitBoundRequirements(checker, on, traitBound);
    }
    // A meet's instance may meet the trait only through its variance, as a union's member may, so
    // its call converts as theirs does (§8.2, §8.3).
    const kind = on.kind === 'meet' ? 'members' : 'computed';
    return requiredFunctionsOf(checker, traitBound.trait).map((declaration, member) =>
      computedRequirement(traitBound, on, { declaration, member }, kind),
    );
  });
}

/** The functions `traitBound` requires of `on`, a type parameter or an `any` type it bounds. */
export function traitBoundRequirements(
  checker: Pick<CheckerContext, 'traitRecordOf'>,
  on: TypeBinder | AnyType,
  traitBound: TraitBound,
): readonly Requirement[] {
  const type = on.kind === 'TypeBinder' ? parameterType(on) : on;
  const substitution = traitBoundSubstitution(traitBound, type);
  return requiredFunctionsOf(checker, traitBound.trait).map((declaration, member) => ({
    declaration,
    substitution,
    origin: { kind: 'traitBound', on, traitBound, member } as const,
  }));
}

/**
 * The `member`-th function of `traitBound`'s trait, `declaration`, required on `on`, a type only an
 * instantiation decides (`awaitsInstantiation`): its witness is the one that type meets the trait
 * with, chosen then; through its members (`kind`) where it may meet it only through variance.
 */
export function computedRequirement(
  traitBound: TraitBound,
  on: Type,
  { declaration, member }: { readonly declaration: FunctionDeclaration; readonly member: number },
  kind: 'computed' | 'members' = 'computed',
): Requirement {
  return {
    declaration,
    substitution: traitBoundSubstitution(traitBound, on),
    origin: { kind, on, through: traitAsAny(traitBound, on), member },
  };
}

/**
 * `witnesses`, what a type meets `bound` with, or the failure reported where they are nothing but
 * what its own trait bounds require and none of those bounds stands for `bound` as the trait's
 * variance says (§8.3): an `any(Tag<Int>)` is no `any(Tag<String>)`, whatever `Tag` requires. Asked
 * of the meeting, once its witnesses are found: a parameter no requirement names shows in no
 * witness's signature, a trait may require none, and a function declared for the type meets the
 * trait whatever its bounds say.
 */
export function heldToVariance(
  meeting: Meeting,
  search: Search,
  witnesses: readonly Witness[] | Failure,
): readonly Witness[] | Failure {
  const { site, type, traitBound: bound } = meeting;
  const { checker } = site;
  const known = knownTraitsOf(checker, type).filter((each) => each.trait === bound.trait);
  if (isFailure(witnesses) || known.length === 0) {
    return witnesses;
  }
  const ownAlone = witnesses.every(
    (witness) =>
      witness.kind === 'field' ||
      (witness.call.kind === 'requirement' &&
        witness.call.requirement.kind === 'traitBound' &&
        witness.call.requirement.traitBound.trait === bound.trait),
  );
  return ownAlone && !known.some((each) => traitBoundFits(each, bound, checker.fitting))
    ? lacks(meeting, search, { kind: 'metAtAnother', bound, known })
    : witnesses;
}
