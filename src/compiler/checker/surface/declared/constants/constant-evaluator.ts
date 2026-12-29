/**
 * The seam through which the checker computes a value at build time (§5.1, §5.5): one request, the
 * whole body its owner owns, closed, in; the value's form or why there is none out. The checker
 * owns it and asks it lazily, once per value, while it checks; an app implements it (lowering the
 * body into a side program and running it) and hands it in where it makes a program's checker
 * (`checkProgram`). Every checker has one.
 *
 * A failure is a run's (`RunFailure`, the one shape the runtime ends with), or the evaluator's own:
 * a result no form can hold, such as a lambda its run made, whose code lives in the run alone.
 */

import type { ConstantFailure } from '../../../../../foundation/language/failures/run-failure.ts';
import type { Entries } from '../../../../../foundation/structures/memo/entries/index.ts';
import type { ModuleId } from '../../../../program/module-ids.ts';
import type { Expression } from '../../../../syntax/expressions/index.ts';
import type { SyntaxNode } from '../../../../syntax/tree/index.ts';
import type { Checker } from '../../../check.ts';
import type { CheckerNote } from '../../../contexts/context.ts';
import type { CheckedBody } from '../../body/checked-body.ts';
import type { ConstantClosureOwner, ConstantForm } from './constant-form.ts';

/**
 * What evaluating a value gives: its form, why there is none, or that what it reaches holds a
 * mistake checking reports where it is, so it didn't run and reports nothing more.
 */
export type ConstantEvaluation =
  | { readonly form: ConstantForm }
  | { readonly failure: ConstantFailure }
  | { readonly reachesMistake: true };

/**
 * What computing a value gave: its run's form; why its run gave none; that the run needs code
 * whose check waits on the value, a cycle; or nothing, a mistake it holds or reaches being
 * reported where it is.
 */
export type Computed =
  | { readonly form: ConstantForm }
  | { readonly failure: ConstantFailure }
  | { readonly cycle: true }
  | undefined;

/**
 * Whether the code a value's run reaches may run, as lowering asks of all it reaches, since only it
 * knows every function the call reaches: of each item, by the item alone (`CleanQuestions`), and
 * of the value, by all its entry reached, before lowering and after it.
 */
export interface CheckedClean extends CleanQuestions {
  /**
   * Whether what the value itself has reached so far holds no error: all its entry reached, the
   * checks noted in its own module run first, as it was before anything was lowered, and since
   * then what the entry noted itself. Asked before lowering starts a result constants share
   * (`shared`), which can't see what the value instantiates and would write a body it refuses.
   */
  readonly ownSoFar: () => boolean;
  /**
   * Whether nothing the value's entry reached holds an error, by one walk of all it read: asked
   * once everything is lowered, before the run, for what lowering read that is no item's code (an
   * annotation's value, a type's layout).
   */
  readonly holdsWhole: () => boolean;
  /**
   * The same questions as lowering asks them inside a result several constants share (an entry
   * lowered once for all whose calls reach it): of the item alone, its text, its check and what it
   * instantiates, noting and reading nothing of this constant. Whoever shares the result asks
   * `ownSoFar` before it and puts the questions to its own check again after it: what the shared
   * result reached is the constant's to judge only then.
   */
  readonly shared: () => CleanQuestions;
}

/** What lowering asks of the code a value's run reaches. */
export interface CleanQuestions {
  /** Asked before a declaration is named by its key. */
  readonly named: (module: ModuleId, node: SyntaxNode) => boolean;
  /** Asked as the body of `node` is read, before it is written; a function's item is checked first. */
  readonly read: (module: ModuleId, node: SyntaxNode) => boolean;
}

/**
 * What owns a value the build computes by a run: a top-level constant; an annotation, at the
 * closed type arguments of the declaration it stands on where its value names them; or the use of
 * an alias computed by a call (§4.6), at the use's type arguments.
 */
export type ValueOwner = Extract<
  ConstantClosureOwner,
  { kind: 'constant' | 'annotation' | 'alias' }
>;

/**
 * The expression giving the value `owner` owns: a constant's initializer, an annotation's value,
 * an alias's call.
 */
export function valueRootOf(owner: ValueOwner): Expression {
  switch (owner.kind) {
    case 'constant':
      return owner.declaration.initializer;
    case 'annotation':
      return owner.annotation.value;
    case 'alias':
      return owner.declaration.type;
    default:
      return owner satisfies never;
  }
}

/** The checking of the expression giving the value `owner` owns, as written. */
export function valueBodyOf(
  checker: Pick<Checker, 'constantBodyOf' | 'annotations' | 'computedAliases'>,
  owner: ValueOwner,
): CheckedBody | undefined {
  switch (owner.kind) {
    case 'constant':
      return checker.constantBodyOf(owner.declaration);
    case 'annotation':
      return checker.annotations.bodyOf(owner.module, owner.annotation);
    case 'alias':
      return checker.computedAliases.bodyOf(owner.declaration);
    default:
      return owner satisfies never;
  }
}

/** The module the value `owner` owns is written in. */
export function valueModuleOf(checker: Pick<Checker, 'moduleOf'>, owner: ValueOwner): ModuleId {
  return owner.kind === 'annotation' ? owner.module : checker.moduleOf(owner.declaration);
}

/** The one request: the whole body `owner` owns, closed, run as a function of no parameters. */
interface ValueRequest {
  readonly owner: ValueOwner;
  readonly checkedClean: CheckedClean;
}

/** Computes a value at build time (§5.1). */
export interface ConstantEvaluator {
  /**
   * What running the body `request` names gives; nothing run where its `checkedClean` says what
   * the lowered body reaches holds a mistake.
   */
  readonly evaluate: (request: ValueRequest) => ConstantEvaluation;
}

/**
 * How an app makes the evaluator of a program's checker, as that checker is made, given it and its
 * revision's entries: what an evaluator keeps from one snapshot to the next is a table of them, so
 * it lives as every result of checking does, taken over by the next snapshot or let go of
 * (incremental-checking.md §1), never in a memo of the evaluator's own.
 */
export type ConstantEvaluatorOf = (
  checker: Checker,
  entries: Pick<Entries<CheckerNote>, 'table'>,
) => ConstantEvaluator;
