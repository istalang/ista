/**
 * What a trait requires (§8.2), as one ordered list every rule reads: its required functions in
 * their order, then its getters, then its associated types. A requirement's position in the list
 * is its index everywhere (`RequirementOrigin.member`, a constraint's witnesses), so a call to one
 * and the witness meeting it find each other by it. Contract types alone: the record is resolved
 * and read in types/traits/trait-record.ts.
 *
 * - A getter requirement, `fn get x(self: Self) -> T` (proposal 22, Rule 1), requires a value
 *   read by `.x`, met by a field the type stores or by a getter giving it
 *   (resolution/conformance/witnesses/meetings.ts). It keeps its declaration, as a function does,
 *   and each reader asks its result of the checker it has (`getterResultOf`), so the record holds
 *   no type: one read here would be resolved before the record is, and a result naming its own
 *   trait in a union asks the record back (§8.3).
 * - Functions keep their declaration: a witness search and lowering call through it.
 * - An associated type keeps its declaration, whose binder `conditionOf` resolves.
 */

import type { RequiredAssociatedType } from '../../../../syntax/declarations/associated-types.ts';
import type { FunctionDeclaration } from '../../../../syntax/declarations/functions.ts';
import type { Type } from '../index.ts';

/** A trait's requirements, in their one order (§8.2). */
export interface TraitRecord {
  readonly requirements: readonly TraitRequirement[];
}

export type TraitRequirement = FunctionRequirement | GetterRequirement | AssociatedRequirement;

export interface FunctionRequirement {
  readonly kind: 'function';
  readonly name: string;
  readonly declaration: FunctionDeclaration;
}

/**
 * A value read by `.name`: `declaration` is the getter requirement writing it, whose result is
 * what it gives; a converted trait's has none and gives `result`, its trait's parameter.
 */
export type GetterRequirement = DeclaredGetter | ConvertedGetter;

interface DeclaredGetter {
  readonly kind: 'getter';
  readonly name: string;
  readonly declaration: FunctionDeclaration;
}

interface ConvertedGetter {
  readonly kind: 'getter';
  readonly name: string;
  readonly declaration: undefined;
  readonly result: Type;
}

export interface AssociatedRequirement {
  readonly kind: 'associated';
  readonly name: string;
  readonly declaration: RequiredAssociatedType;
}
