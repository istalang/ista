/**
 * The error type (index.ts `Type`): what a type is where a diagnostic explains it, apart from the
 * types a program spells. Each way its mistake is reported is a variant of its own, so a reader
 * dispatches on it rather than reconstructing who reports it.
 */

import type { ConstantFailure } from '../../../../foundation/language/failures/run-failure.ts';
import type { AssociatedUse } from './alias-uses.ts';
import type { ComputedAlias } from './computed/computed-aliases.ts';
import type { RecursiveUse, Type, WrittenThrough } from './index.ts';

/**
 * A use that names no type: one of a type `match` (§4.6), when which case matches its subject runs
 * past its budget (proposal 21, Rule 2), its reduction reaches the use itself before any struct
 * type holds it, so it would be itself, or it is recursive and its values would hold themselves
 * through `field` (§5.2); one of an alias computed by a call, when its run gave none (`computed`);
 * or an associated type whose body is no type `match`, when expanding it reaches an associated
 * type being expanded again (§5.2), which only a type `match` closes into a recursive type.
 */
export type UnreducedUse =
  | { readonly use: RecursiveUse; readonly cause: 'itself' | 'budget' }
  | { readonly use: RecursiveUse; readonly cause: 'holdsItself'; readonly field: string }
  | { readonly use: ComputedUse; readonly cause: 'computed'; readonly why: ComputingFailure }
  | { readonly use: AssociatedUse; readonly cause: 'expandsItself' };

/** A use of an alias computed by a call, by its declaration and arguments (§4.6). */
export interface ComputedUse extends RecursiveUse {
  readonly declaration: ComputedAlias;
}

/**
 * Why the call computing an alias's use gave no type (§4.6): its run failed; what it gave is
 * outside the bound the alias states, or within it and of a kind a use may not hold (`notSimple`); computing it needs
 * the use itself, through `links`, the declarations between the use and itself.
 */
export type ComputingFailure =
  | ConstantFailure
  | { readonly kind: 'outsideBound'; readonly result: Type; readonly bound: string }
  | { readonly kind: 'notSimple'; readonly result: Type }
  | { readonly kind: 'cycle'; readonly links: readonly string[] };

/**
 * A type a diagnostic explains, by default one reported where it arose. A use naming no type is
 * one, carrying that use and why, which the check of each instantiation reaching it reports
 * (constructs/declarations/noted-checks/reduction-requirements.ts). One `unsettled`, read only inside
 * settling for a placeholder it couldn't settle, nothing reports (inference/settling/settle.ts).
 */
export interface ErrorType extends WrittenThrough {
  readonly kind: 'error';
  readonly unreduced?: UnreducedUse | undefined;
  readonly unsettled?: true | undefined;
}
