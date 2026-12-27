/**
 * What a generic function's code asks that only an instantiation answers, kept as sets closed over
 * the generic functions it calls (§8.1): its own code's, and each callee's read through the call's
 * type arguments, its witnesses' and waits' calls among them.
 *
 * - Only an item naming the function's own type parameters is kept: any other is the same in every
 *   instantiation, and was judged where it is written.
 * - A cycle of calls is closed together (foundation/structures/graphs/closed-sets.ts).
 * - **The instantiations a function's calls reach have a budget** (chains/chain-budget.ts),
 *   counted in the types their type arguments are built from: each of `f0`..`fn` calling the next
 *   at two types built from its own argument reaches 2^n, and calling it at `(S, S)` one of 2^n
 *   parts, before any is made. It is counted here once, of the calls themselves, a function's
 *   own and its callees' alike, whatever else they leave: a function past it (`isPast`) holds
 *   only that, as does every generic caller giving it type parameters of its own, and whoever
 *   instantiates one refuses it (5146).
 * - **Every other set is read within it** (`over`): of a function past the budget it is empty,
 *   so none grows past what the calls counted reach, and no reader asks the budget itself.
 * - It lives with the expansion rule, whose chains of instances read it (chains/): the noted
 *   checks (../noted-checks/) read this folder, which reads none of theirs.
 */

import { distinctItems } from '../../../../../foundation/structures/equality.ts';
import { closedSets } from '../../../../../foundation/structures/graphs/closed-sets.ts';
import type { FunctionDeclaration } from '../../../../syntax/declarations/functions.ts';
import type { CheckerContext, CheckerNote } from '../../../contexts/context.ts';
import { ownParametersOf, passingCallsOf } from '../../../rules/reach/index.ts';
import type { FunctionCall } from '../../../surface/calls/resolved-call.ts';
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
  /** `item` with each of its types as `mapping` makes it. */
  readonly mapped: (item: Item, mapping: TypeMapping) => Item;
  /** The types an item is kept by, where one names the function's own type parameters. */
  readonly typesOf: (item: Item) => readonly Type[];
  /** The types that tell one item from another. */
  readonly keyedBy: (item: Item) => readonly Type[];
}

/** A function at its type arguments, as a call instantiating it gives them. */
export type Instance = Pick<FunctionCall, 'function' | 'typeArguments'>;

/** That the instantiations a function's calls reach passed the budget: held in their place. */
const past = Symbol('past budget');
type Reached = Instance | typeof past;

/** What a caller keeps of its callee's items: all `callees`, or `kept`, those mapped by `call`. */
type Kept<Item> = (
  call: FunctionCall,
  callees: readonly Item[],
  kept: () => readonly Item[],
) => readonly Item[];

/** Each function's sets, closed over its callees (the banner). */
export class ClosedCalls {
  readonly #checker: CheckerContext;
  readonly #past: { readonly get: (declaration: FunctionDeclaration) => boolean };

  constructor(checker: CheckerContext) {
    this.#checker = checker;
    const { identityOf, typeKey } = checker.typeKeys;
    const keyOf = (item: Reached) =>
      item === past
        ? 'past'
        : [identityOf(item.function), ...item.typeArguments.map(typeKey)].join(' ');
    const costOf = (items: readonly Reached[]) =>
      items.reduce((sum, item) => sum + (item === past ? 0 : instanceCost(item.typeArguments)), 0);
    // Each is counted once: a key is spelled only of an item within the budget alone.
    const isOver = (items: readonly Reached[]) =>
      items.includes(past) ||
      items.some((item) => costOf([item]) > chainBudget) ||
      (costOf(items) > chainBudget &&
        costOf(distinctItems(items, () => true, keyOf)) > chainBudget);
    const reached = this.#closed<Reached>(
      {
        name: 'instantiations reached',
        own: (declaration) => passingCallsOf(checker, declaration),
        mapped: (item, { type }) =>
          item === past ? item : { ...item, typeArguments: item.typeArguments.map(type) },
        typesOf: (item) => (item === past ? [] : item.typeArguments),
        keyedBy: () => [],
      },
      keyOf,
      // A callee is judged by all it reaches, and what the call makes of that before it is kept.
      (_call, callees, kept) => {
        if (isOver(callees)) {
          return [past];
        }
        const items = kept();
        return isOver(items) ? [past] : items;
      },
    );
    this.#past = checker.entries.table({
      name: 'instantiations past the budget',
      compute: (declaration: FunctionDeclaration) => isOver(reached(declaration)),
    });
  }

  /**
   * Whether the instantiations the calls of `declaration` reach, its own and its callees', passed
   * the budget (the banner): true of every instantiation of it, each refused where it is made.
   */
  isPast(declaration: FunctionDeclaration): boolean {
    return this.#past.get(declaration);
  }

  /**
   * The items of one kind each function holds, its callees' among them; none for a function with
   * no type parameters, or one past the budget.
   */
  over<Item extends object>(
    items: CallItems<Item>,
  ): (declaration: FunctionDeclaration) => readonly Item[] {
    const { typeKey } = this.#checker.typeKeys;
    const held = this.#closed<Item>(
      items,
      (item) => items.keyedBy(item).map(typeKey).join(' '),
      (call, _callees, kept) => (this.isPast(call.function) ? [] : kept()),
    );
    return (declaration) => (this.isPast(declaration) ? [] : held(declaration));
  }

  /** The sets of `items`, closed: `keyOf` tells two apart, `keep` what a caller reads of a callee. */
  #closed<Item>(
    { name, own: ownItems, mapped, typesOf }: CallItems<Item>,
    keyOf: (item: Item) => string,
    keep: Kept<Item>,
  ): (declaration: FunctionDeclaration) => readonly Item[] {
    const checker = this.#checker;
    const held = closedSets<CheckerNote, FunctionDeclaration, FunctionCall, Item>(checker.entries, {
      name,
      own: (declaration) => ownItems(declaration, ownParametersOf(declaration)),
      identityOf: checker.typeKeys.identityOf,
      edgesOf: (declaration) => passingCallsOf(checker, declaration),
      targetOf: (call) => call.function,
      through: (caller, call, callees) => {
        const own = ownParametersOf(caller);
        return keep(call, callees, () => {
          const mapping = typeMappingOf(checker, call);
          return callees
            .map((item) => mapped(item, mapping))
            .filter((item) => typesOf(item).some((type) => mentionsAnyOf(type, own)));
        });
      },
      keyOf,
    });
    return (declaration) => (ownParametersOf(declaration).size === 0 ? [] : held(declaration));
  }
}

/** How `call` maps the types of what its callee holds: by its type arguments. */
export function typeMappingOf(
  { typeRules }: Pick<CheckerContext, 'typeRules'>,
  call: Instance,
): TypeMapping {
  const substitution = substitutionFor(call.function.typeParameters, call.typeArguments);
  return {
    type: (type) => substitute(type, substitution, typeRules),
    any: (type) => substituteAny(type, substitution, typeRules),
  };
}
