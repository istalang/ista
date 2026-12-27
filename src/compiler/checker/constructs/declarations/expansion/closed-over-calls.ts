/**
 * What a generic declaration's instantiation reaches that only the instantiation answers, kept as
 * sets closed over the generic declarations it uses (§8.1): a function's own code's, and each
 * callee's read through the call's type arguments, its witnesses' and waits' calls among them.
 *
 * - Only an item naming the declaration's own type parameters is kept: any other is the same in
 *   every instantiation, and was judged where it is written.
 * - A cycle of uses is closed together (foundation/structures/graphs/closed-sets.ts).
 * - **The instantiations a declaration reaches have one budget** (chains/chain-budget.ts),
 *   counted in the types their type arguments are built from: each of `f0`..`fn` calling the next
 *   at two types built from its own argument reaches 2^n, and calling it at `(S, S)` one of 2^n
 *   parts, before any is made. It is counted here once, over one graph: a function's edges are
 *   its calls and the declared types its code makes (a parameter's, its result's, a value's), a
 *   type's the declared types its fields name (expansion/types.ts), so calls times types are
 *   counted as either alone is. A declaration past it (`isPast`) holds only that, as does every
 *   generic user giving it type parameters of its own: whoever instantiates a function refuses
 *   it, and a type is refused wherever it is named, its fields naming types cut (5146).
 * - **Every other set is read within it** (`over`): of a function past the budget it is empty,
 *   so none grows past what the uses counted reach, and no reader asks the budget itself.
 * - It lives with the expansion rule, whose chains of instances read it (chains/): the noted
 *   checks (../noted-checks/) read this folder, which reads none of theirs.
 */

import { distinctItems } from '../../../../../foundation/structures/equality.ts';
import { closedSets } from '../../../../../foundation/structures/graphs/closed-sets.ts';
import { typeParametersOf } from '../../../../syntax/declarations/binders.ts';
import type { FieldedDeclaration } from '../../../../syntax/declarations/field-defaults.ts';
import type { FunctionDeclaration } from '../../../../syntax/declarations/functions.ts';
import type { CheckerContext, CheckerNote } from '../../../contexts/context.ts';
import { madeTypesOf, passingCallsOf } from '../../../rules/reach/index.ts';
import type { FunctionCall } from '../../../surface/calls/resolved-call.ts';
import { substitute, substituteAny } from '../../../types/parts/substitution.ts';
import { substitutionFor } from '../../../types/parts/substitution-building.ts';
import { mentionsAnyOf } from '../../../types/parts/type-parts.ts';
import type { AnyType, NominalType, OpenKey, Type } from '../../../types/type/index.ts';
import { chainBudget, instanceCost } from './chains/chain-budget.ts';
import { typeUsesIn } from './types.ts';

/** How a call maps the types of what its callee holds. */
export interface TypeMapping {
  readonly type: (type: Type) => Type;
  readonly any: (type: AnyType) => AnyType;
}

/** What one kind of item is, held by declarations of kind `Node`. */
interface Items<Item, Node extends Generic> {
  /** Unique among the revision's tables. */
  readonly name: string;
  /** The items `declaration` holds itself, `own` its type parameters. */
  readonly own: (declaration: Node, own: ReadonlySet<OpenKey>) => readonly Item[];
  /** `item` with each of its types as `mapping` makes it. */
  readonly mapped: (item: Item, mapping: TypeMapping) => Item;
  /** The types an item is kept by, where one names the function's own type parameters. */
  readonly typesOf: (item: Item) => readonly Type[];
  /** The types that tell one item from another. */
  readonly keyedBy: (item: Item) => readonly Type[];
}

/** What one kind of item a function's code holds is. */
export type CallItems<Item> = Items<Item, FunctionDeclaration>;

/** A function at its type arguments, as a call instantiating it gives them. */
export type Instance = Pick<FunctionCall, 'function' | 'typeArguments'>;

/** A declaration instantiations are made of: a generic function, or a declared type with fields. */
type Generic = FunctionDeclaration | FieldedDeclaration;

/** A generic declaration at type arguments, as a call or a named type instantiates it. */
interface Use<Used extends Generic = Generic> {
  readonly used: Used;
  readonly typeArguments: readonly Type[];
}

/** That the instantiations a declaration reaches passed the budget: held in their place. */
const past = Symbol('past budget');
type Reached = Use | typeof past;

/** What a user keeps of what it uses holds: all `held`, or `kept`, those mapped by `use`. */
type Kept<Item> = (use: Use, held: readonly Item[], kept: () => readonly Item[]) => readonly Item[];

/** How a set is closed: what tells two items apart, the edges, and what a user reads of one. */
interface Closing<Item, Node extends Generic> {
  readonly keyOf: (item: Item) => string;
  readonly usesOf: (declaration: Node) => readonly Use<Node>[];
  readonly keep: Kept<Item>;
}

const useOfCall = ({ function: used, typeArguments }: FunctionCall): Use<FunctionDeclaration> => ({
  used,
  typeArguments,
});

const useOfType = ({ entity, arguments: typeArguments }: NominalType): Use => ({
  used: entity.declaration as FieldedDeclaration,
  typeArguments,
});

/** The type parameters `declaration` declares. */
function ownOf(declaration: Generic): ReadonlySet<OpenKey> {
  return new Set<OpenKey>(typeParametersOf(declaration.typeParameters));
}

/** Each generic declaration's sets, closed over what it uses (the banner). */
export class ClosedCalls {
  readonly #checker: CheckerContext;
  readonly #past: { readonly get: (declaration: Generic) => boolean };

  constructor(checker: CheckerContext) {
    this.#checker = checker;
    const { identityOf, typeKey } = checker.typeKeys;
    const keyOf = (item: Reached) =>
      item === past
        ? 'past'
        : [identityOf(item.used), ...item.typeArguments.map(typeKey)].join(' ');
    const costOf = (items: readonly Reached[]) =>
      items.reduce((sum, item) => sum + (item === past ? 0 : instanceCost(item.typeArguments)), 0);
    // Each is counted once: a key is spelled only of an item within the budget alone.
    const isOver = (items: readonly Reached[]) =>
      items.includes(past) ||
      items.some((item) => costOf([item]) > chainBudget) ||
      (costOf(items) > chainBudget &&
        costOf(distinctItems(items, () => true, keyOf)) > chainBudget);
    /** The generic declarations `declaration` instantiates at types built from its own. */
    const usesOf = (declaration: Generic): readonly Use[] => {
      if (declaration.kind !== 'FunctionDeclaration') {
        return checker.typeUsesOf(declaration).map(useOfType);
      }
      const made = madeTypesOf(checker, declaration).flatMap(typeUsesIn);
      return [...passingCallsOf(checker, declaration).map(useOfCall), ...made.map(useOfType)];
    };
    const reached = this.#closed<Reached, Generic>(
      {
        name: 'instantiations reached',
        own: (declaration, own) =>
          usesOf(declaration).filter((use) =>
            use.typeArguments.some((type) => mentionsAnyOf(type, own)),
          ),
        mapped: (item, { type }) =>
          item === past ? item : { ...item, typeArguments: item.typeArguments.map(type) },
        typesOf: (item) => (item === past ? [] : item.typeArguments),
        keyedBy: () => [],
      },
      {
        keyOf,
        usesOf,
        // A use is judged by all it reaches, and what the use makes of that before it is kept.
        keep: (_use, held, kept) => {
          if (isOver(held)) {
            return [past];
          }
          const items = kept();
          return isOver(items) ? [past] : items;
        },
      },
    );
    this.#past = checker.entries.table({
      name: 'instantiations past the budget',
      compute: (declaration: Generic) => isOver(reached(declaration)),
    });
  }

  /**
   * Whether the instantiations `declaration` reaches, its own uses' and theirs, passed the budget
   * (the banner): true of every instantiation of it, each refused where it is made.
   */
  isPast(declaration: Generic): boolean {
    return this.#past.get(declaration);
  }

  /**
   * The items of one kind each function holds, its callees' among them; none for a function with
   * no type parameters, or one past the budget.
   */
  over<Item extends object>(
    items: CallItems<Item>,
  ): (declaration: FunctionDeclaration) => readonly Item[] {
    const checker = this.#checker;
    const { typeKey } = checker.typeKeys;
    const held = this.#closed<Item, FunctionDeclaration>(items, {
      keyOf: (item) => items.keyedBy(item).map(typeKey).join(' '),
      usesOf: (declaration) => passingCallsOf(checker, declaration).map(useOfCall),
      keep: (use, _held, kept) => (this.isPast(use.used) ? [] : kept()),
    });
    return (declaration) => (this.isPast(declaration) ? [] : held(declaration));
  }

  /** The sets of `items`, closed as `closing` says. */
  #closed<Item, Node extends Generic>(
    { name, own: ownItems, mapped, typesOf }: Items<Item, Node>,
    { keyOf, usesOf, keep }: Closing<Item, Node>,
  ): (declaration: Node) => readonly Item[] {
    const checker = this.#checker;
    const held = closedSets<CheckerNote, Node, Use<Node>, Item>(checker.entries, {
      name,
      own: (declaration) => ownItems(declaration, ownOf(declaration)),
      identityOf: checker.typeKeys.identityOf,
      edgesOf: usesOf,
      targetOf: (use) => use.used,
      through: (user, use, items) => {
        const own = ownOf(user);
        return keep(use, items, () => {
          const mapping = mappingOf(checker, use);
          return items
            .map((item) => mapped(item, mapping))
            .filter((item) => typesOf(item).some((type) => mentionsAnyOf(type, own)));
        });
      },
      keyOf,
    });
    return (declaration) => (declaration.typeParameters.length === 0 ? [] : held(declaration));
  }
}

/** How `use` maps the types of what it uses holds: by its type arguments. */
function mappingOf({ typeRules }: Pick<CheckerContext, 'typeRules'>, use: Use): TypeMapping {
  const substitution = substitutionFor(use.used.typeParameters, use.typeArguments);
  return {
    type: (type) => substitute(type, substitution, typeRules),
    any: (type) => substituteAny(type, substitution, typeRules),
  };
}

/** How `call` maps the types of what its callee holds: by its type arguments. */
export function typeMappingOf(
  checker: Pick<CheckerContext, 'typeRules'>,
  call: Instance,
): TypeMapping {
  return mappingOf(checker, useOfCall(call as FunctionCall));
}
