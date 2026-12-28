/**
 * What a generic declaration's instantiation reaches that only the instantiation answers, kept as
 * sets closed over the generic declarations it uses (§8.1): a function's own code's, and each
 * callee's read through the call's type arguments, its witnesses' and waits' calls among them.
 *
 * - Only an item naming the declaration's own type parameters is kept, and only a use giving
 *   them is an edge, a call or a named type alike: any other is the same in every
 *   instantiation, and was judged where it is written.
 * - A cycle of calls is closed together (foundation/structures/graphs/closed-sets.ts).
 * - **The instantiations a declaration reaches have one budget** (chains/chain-budget.ts),
 *   counted in the types their type arguments are built from: each of `f0`..`fn` calling the next
 *   at two types built from its own argument reaches 2^n, and calling it at `(S, S)` one of 2^n
 *   parts, before any is made. It is counted over one graph: a function's edges are its calls and
 *   the declared types its code makes (a parameter's, its result's, a value's), a type's the
 *   declared types its fields name (expansion/types.ts), so calls times types are counted as
 *   either alone is.
 * - **It is counted by a walk, and nothing of it is kept** (`#reachesPast`): from the
 *   declaration's own uses through theirs, each instantiation counted once, ended at the budget.
 *   A set kept per declaration would hold each one's whole tail again at its own arguments: 200
 *   types each naming the next at `Array<T>` are 20,100 types under the first and 1.3 million
 *   kept in all, though no one of them nears the budget.
 * - An instantiation whose type arguments nest deeper than code writes (`nestsTooDeep`) is past
 *   it alone: every later walk over such a type would cost the stack, lowering's among them.
 * - A declaration past it (`isPast`) is refused where it is used (5146, ../noted-checks/), and a
 *   type's fields naming types are cut.
 * - **Every other set is read within it** (`over`): of a function past the budget it is empty,
 *   so none grows past what the uses counted reach, and no reader asks the budget itself.
 * - It lives with the expansion rule, whose chains of instances read it (chains/): the noted
 *   checks (../noted-checks/) read this folder, which reads none of theirs.
 */

import { closedSets } from '../../../../../foundation/structures/graphs/closed-sets.ts';
import type { TypeParameters } from '../../../../syntax/declarations/binders.ts';
import type { FieldedDeclaration } from '../../../../syntax/declarations/field-defaults.ts';
import type { FunctionDeclaration } from '../../../../syntax/declarations/functions.ts';
import type { CheckerContext, CheckerNote } from '../../../contexts/context.ts';
import { madeTypesOf, ownParametersOf, passingCallsOf } from '../../../rules/reach/index.ts';
import type { FunctionCall } from '../../../surface/calls/resolved-call.ts';
import { substitute, substituteAny } from '../../../types/parts/substitution.ts';
import { substitutionFor } from '../../../types/parts/substitution-building.ts';
import { mentionsAnyOf } from '../../../types/parts/type-parts.ts';
import type { AnyType, OpenKey, Type } from '../../../types/type/index.ts';
import { nestsTooDeep } from '../../../types/type/type-children.ts';
import { chainBudget, instanceCost } from './chains/chain-budget.ts';
import { isFielded, typeUsesIn } from './types.ts';

/** How a call maps the types of what its callee holds. */
export interface TypeMapping {
  readonly type: (type: Type) => Type;
  readonly any: (type: AnyType) => AnyType;
}

/** What one kind of item a function's code holds is. */
export interface FunctionItems<Item> {
  /** Unique among the revision's tables. */
  readonly name: string;
  /** The items `declaration` holds itself, `own` its type parameters. */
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

/** A declaration instantiations are made of: a generic function, or a declared type with fields. */
type Generic = FunctionDeclaration | FieldedDeclaration;

/** Whether instantiations are made of `declaration`, which the budget counts. */
export function isCounted(declaration: Parameters<typeof isFielded>[0]): declaration is Generic {
  return declaration.kind === 'FunctionDeclaration' || isFielded(declaration);
}

/** A generic declaration at type arguments, as a call or a named type instantiates it. */
interface Use {
  readonly used: Generic;
  readonly typeArguments: readonly Type[];
}

/** Each generic declaration's sets, closed over what it uses (the banner). */
export class ClosedUses {
  readonly #checker: CheckerContext;
  readonly #past: { readonly get: (declaration: Generic) => boolean };

  constructor(checker: CheckerContext) {
    this.#checker = checker;
    this.#past = checker.entries.table({
      name: 'instantiations past the budget',
      compute: (declaration: Generic) => this.#reachesPast(declaration),
    });
  }

  /**
   * Whether the instantiations `declaration` reaches, its own uses' and theirs, passed the budget
   * (the banner): true of every instantiation of it, each refused where it is made.
   */
  isPast(declaration: Generic): boolean {
    return declaration.typeParameters.length > 0 && this.#past.get(declaration);
  }

  /** The generic declarations `declaration` instantiates at types built from its own. */
  #usesOf(declaration: Generic): readonly Use[] {
    const checker = this.#checker;
    const own = ownParametersOf(declaration);
    const types =
      declaration.kind === 'FunctionDeclaration'
        ? madeTypesOf(checker, declaration).flatMap(typeUsesIn)
        : checker.typeUsesOf(declaration);
    const calls =
      declaration.kind === 'FunctionDeclaration' ? passingCallsOf(checker, declaration) : [];
    return [
      ...calls.map((call) => ({ used: call.function, typeArguments: call.typeArguments })),
      ...types.map((type) => ({ used: type.entity.declaration, typeArguments: type.arguments })),
    ].filter((use) => use.typeArguments.some((type) => mentionsAnyOf(type, own)));
  }

  /**
   * Whether what `root` reaches costs more than the budget: a walk from its own uses through
   * theirs, each read by the type arguments reaching it and counted once, which ends at the
   * budget. A use leading back to a declaration it was reached through is counted and not
   * followed: a cycle growing what it passes on is the endless rule's to report (function-edges.ts,
   * types.ts), and one growing nothing brings what was counted.
   */
  #reachesPast(root: Generic): boolean {
    const checker = this.#checker;
    const { identityOf, typeKey } = checker.typeKeys;
    const own = ownParametersOf(root);
    const counted = new Set<string>();
    /** What counting `use` adds: nothing counted before; a key is spelled only within the budget. */
    const adds = ({ used, typeArguments }: Use): number => {
      const cost = instanceCost(typeArguments);
      // One nesting deeper than any walk over it survives is past it whatever it counts.
      if (cost > chainBudget || typeArguments.some(nestsTooDeep)) {
        return chainBudget + 1;
      }
      const key = [identityOf(used), ...typeArguments.map(typeKey)].join(' ');
      if (counted.has(key)) {
        return 0;
      }
      counted.add(key);
      return cost;
    };
    const through = new Set<Generic>([root]);
    const pending: (Use | { readonly left: Generic })[] = [...this.#usesOf(root)];
    let cost = 0;
    for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
      if ('left' in next) {
        through.delete(next.left);
      } else {
        const added = adds(next);
        cost += added;
        if (cost > chainBudget) {
          return true;
        }
        if (added > 0 && !through.has(next.used)) {
          through.add(next.used);
          const { type } = typeMappingOf(checker, next.used.typeParameters, next.typeArguments);
          const brought = this.#usesOf(next.used)
            .map((use) => ({ ...use, typeArguments: use.typeArguments.map(type) }))
            .filter((use) => use.typeArguments.some((argument) => mentionsAnyOf(argument, own)));
          pending.push({ left: next.used }, ...brought);
        }
      }
    }
    return false;
  }

  /**
   * The items of one kind each function holds, its callees' among them; none for a function with
   * no type parameters, or one past the budget.
   */
  over<Item extends object>(
    items: FunctionItems<Item>,
  ): (declaration: FunctionDeclaration) => readonly Item[] {
    const checker = this.#checker;
    const { identityOf, typeKey } = checker.typeKeys;
    const { name, own: ownItems, mapped, typesOf, keyedBy } = items;
    const held = closedSets<CheckerNote, FunctionDeclaration, FunctionCall, Item>(checker.entries, {
      name,
      own: (declaration) => ownItems(declaration, ownParametersOf(declaration)),
      identityOf,
      edgesOf: (declaration) => passingCallsOf(checker, declaration),
      targetOf: (call) => call.function,
      through: (user, call, reached) => {
        if (this.isPast(call.function)) {
          return [];
        }
        const own = ownParametersOf(user);
        const mapping = typeMappingOf(checker, call.function.typeParameters, call.typeArguments);
        return reached
          .map((item) => mapped(item, mapping))
          .filter((item) => typesOf(item).some((type) => mentionsAnyOf(type, own)));
      },
      keyOf: (item) => keyedBy(item).map(typeKey).join(' '),
    });
    return (declaration) =>
      declaration.typeParameters.length === 0 || this.isPast(declaration) ? [] : held(declaration);
  }
}

/** How a use giving `typeParameters` the `typeArguments` maps the types of what it uses holds. */
export function typeMappingOf(
  { typeRules }: Pick<CheckerContext, 'typeRules'>,
  typeParameters: TypeParameters,
  typeArguments: readonly Type[],
): TypeMapping {
  const substitution = substitutionFor(typeParameters, typeArguments);
  return {
    type: (type) => substitute(type, substitution, typeRules),
    any: (type) => substituteAny(type, substitution, typeRules),
  };
}
