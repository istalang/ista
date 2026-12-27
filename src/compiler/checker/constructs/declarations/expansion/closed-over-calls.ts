/**
 * What a generic function's code asks that only an instantiation answers, kept as sets closed over
 * the generic functions it calls (§8.1): its own code's, and each callee's read through the call's
 * type arguments, its witnesses' and waits' calls among them.
 *
 * - Only an item naming the function's own type parameters is kept: any other is the same in every
 *   instantiation, and was judged where it is written.
 * - A cycle of calls is closed together (foundation/structures/graphs/closed-sets.ts).
 * - **What passes through one call has a budget** (chains/chain-budget.ts), counted in the types
 *   its items are kept by: each of `f0`..`fn` calling the next at two types built from its own
 *   argument holds 2^n items, and calling it at `(S, S)` one of 2^n parts, before any is
 *   instantiated. Past it the caller holds one thing, that it is past (`isPast`), and so does
 *   every generic caller giving it type parameters of its own: each instantiation of one is
 *   refused, by whoever reads the items (5146). What a set holds is so bounded by the calls its
 *   function writes, and no key is spelled of a type too large to spell.
 * - It lives with the expansion rule, whose chains of instances read it (chains/): the noted
 *   checks (../noted-checks/) read this folder, which reads none of theirs.
 */

import { closedSets } from '../../../../../foundation/structures/graphs/closed-sets.ts';
import type { FunctionDeclaration } from '../../../../syntax/declarations/functions.ts';
import type { CheckerContext, CheckerNote } from '../../../contexts/context.ts';
import { ownParametersOf, passingCallsOf } from '../../../rules/reach/index.ts';
import type { FunctionCall } from '../../../surface/calls/resolved-call.ts';
import { isKnown } from '../../../types/parts/knowing.ts';
import { substitute, substituteAny } from '../../../types/parts/substitution.ts';
import { substitutionFor } from '../../../types/parts/substitution-building.ts';
import { mentionsAnyOf } from '../../../types/parts/type-parts.ts';
import type { AnyType, OpenKey, Type } from '../../../types/type/index.ts';
import { chainBudget, instanceCost } from './chains/chain-budget.ts';

/** How a call maps the types of what its callee holds. */
export interface TypeMapping {
  readonly type: (type: Type) => Type;
  readonly any: (type: AnyType) => AnyType;
}

/** What one kind of item is. */
export interface CallItems<Item> {
  /** Unique among the revision's tables. */
  readonly name: string;
  /** The items `declaration`'s own code holds, `own` its type parameters. */
  readonly own: (declaration: FunctionDeclaration, own: ReadonlySet<OpenKey>) => readonly Item[];
  /** The types an item is kept by, where one names the function's own type parameters. */
  readonly typesOf: (item: Item) => readonly Type[];
  /** `item` with each of its types as `mapping` makes it. */
  readonly mapped: (item: Item, mapping: TypeMapping) => Item;
  /** The types that tell one item from another. */
  readonly keyedBy: (item: Item) => readonly Type[];
}

/** That a function's items passed the budget of a call (the banner): held in their place. */
const past = Symbol('past budget');

/** Each function's items, closed over its callees (the banner). */
export interface ClosedOverCalls<Item> {
  /** The items of `declaration`, its callees' among them; none for one with no type parameters. */
  readonly of: (declaration: FunctionDeclaration) => readonly Item[];
  /**
   * Whether what `declaration` holds passed the budget, so `of` gives only some of it, at an
   * instantiation `typeArguments` decide: one leaving some open is its caller's, which holds
   * that it is past too.
   */
  readonly isPast: (declaration: FunctionDeclaration, typeArguments: Iterable<Type>) => boolean;
}

export function closedOverCalls<Item extends object>(
  checker: CheckerContext,
  { name, own: ownItems, typesOf, mapped, keyedBy }: CallItems<Item>,
): ClosedOverCalls<Item> {
  type Held = Item | typeof past;
  const costOf = (item: Item) => instanceCost(keyedBy(item));
  const held = closedSets<CheckerNote, FunctionDeclaration, FunctionCall, Held>(checker.entries, {
    name,
    own: (declaration) => ownItems(declaration, ownParametersOf(declaration)),
    identityOf: checker.typeKeys.identityOf,
    edgesOf: (declaration) => passingCallsOf(checker, declaration),
    targetOf: (call) => call.function,
    through: (caller, call, callees) => {
      const own = ownParametersOf(caller);
      const names = (type: Type) => mentionsAnyOf(type, own);
      if (callees.includes(past)) {
        // Decided where the call is, once its type arguments name none of the caller's.
        return call.typeArguments.some(names) ? [past] : [];
      }
      const mapping = typeMappingOf(checker, call);
      const kept = callees
        .filter((item) => item !== past)
        .map((item) => mapped(item, mapping))
        .filter((item) => typesOf(item).some(names));
      const cost = kept.reduce((sum, item) => sum + costOf(item), 0);
      return cost > chainBudget ? [past] : kept;
    },
    keyOf: (item) =>
      item === past
        ? 'past'
        : keyedBy(item)
            .map((type) => checker.typeKeys.typeKey(type))
            .join(' '),
  });
  const heldBy = (declaration: FunctionDeclaration) =>
    ownParametersOf(declaration).size === 0 ? [] : held(declaration);
  return {
    of: (declaration) => heldBy(declaration).filter((item) => item !== past),
    isPast: (declaration, typeArguments) =>
      heldBy(declaration).includes(past) && [...typeArguments].every(isKnown),
  };
}

/** How `call` maps the types of what its callee holds: by its type arguments. */
export function typeMappingOf(
  { typeRules }: Pick<CheckerContext, 'typeRules'>,
  call: Pick<FunctionCall, 'function' | 'typeArguments'>,
): TypeMapping {
  const substitution = substitutionFor(call.function.typeParameters, call.typeArguments);
  return {
    type: (type) => substitute(type, substitution, typeRules),
    any: (type) => substituteAny(type, substitution, typeRules),
  };
}
