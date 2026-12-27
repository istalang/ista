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

import type { RunFailure } from '../../../../../foundation/language/run-failure.ts';
import type { Entries } from '../../../../../foundation/structures/memo/entries/index.ts';
import type { ModuleId } from '../../../../program/module-ids.ts';
import type { Expression } from '../../../../syntax/expressions/index.ts';
import type { SyntaxNode } from '../../../../syntax/tree/index.ts';
import type { Checker } from '../../../check.ts';
import type { CheckerNote } from '../../../contexts/context.ts';
import type { ConstantClosureOwner, ConstantForm } from './constant-form.ts';

/** Why a value has no form: its run failed, or what it gave can't be a form. */
export type ConstantFailure =
  | RunFailure
  | { readonly kind: 'unconvertible'; readonly what: string };

/**
 * What evaluating a value gives: its form, why there is none, or that what it reaches holds a
 * mistake checking reports where it is, so it didn't run and reports nothing more.
 */
export type ConstantEvaluation =
  | { readonly form: ConstantForm }
  | { readonly failure: ConstantFailure }
  | { readonly reachesMistake: true };

/**
 * Whether everything checked while computing the constant so far, the bodies lowering the call
 * checked among it, holds no error, nor does the text of the item `node`, of `module`, stands in:
 * what lowering asks of all it reaches, since only it knows every function the call reaches.
 */
export interface CheckedClean extends CleanQuestions {
  /**
   * Whether what the constant itself has reached so far holds no error, the checks noted in its
   * own module run first: what the constant instantiates is judged in its own entry, so it is
   * asked before lowering starts a result constants share (`shared`), which can't see it and would
   * write a body the constant's own instantiation refuses.
   */
  readonly ownSoFar: () => boolean;
  /**
   * Whether a body the run would read was being checked when it was asked for, its check waiting
   * on this value: a cycle, which stopped the run and which the value's owner reports.
   */
  readonly reachedChecking: () => boolean;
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
export type ValueOwner = Extract<ConstantClosureOwner, { kind: 'constant' | 'annotation' | 'alias' }>;

/** A value written where its failure is reported: a constant's or an annotation's. */
export type WrittenValueOwner = Exclude<ValueOwner, { kind: 'alias' }>;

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
      return owner.call;
    default:
      return owner satisfies never;
  }
}

/** The one request: the whole body `owner` owns, closed, run as a function of no parameters. */
export interface ValueRequest {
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
