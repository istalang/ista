/**
 * A value the build computes (§5.1): a top-level constant's and an annotation's, one way. Its
 * whole expression is the body of a function of no parameters, lowered and run by the program's
 * evaluator (`ConstantEvaluator`), and what the run gave is read back as a form; the checker builds
 * no value of its own, so compile time and run time can't disagree on what an expression gives.
 *
 * - **Literal syntax is read with no run** (literal-value.ts): a shortcut giving the value the run
 *   would, which most annotations and many constants are.
 * - **Nothing runs over a mistake**: the value's own checking must hold none, and lowering asks of
 *   each declaration it reaches (`CheckedClean`). The mistake is reported where it is, so the value
 *   reports nothing more.
 * - **A value whose run needs a body being checked is a cycle** (5961, 5027): that check waits on
 *   the value, as a body's derived codec reads a `@JsonName`; reported at the value, nothing run.
 * - **A run's failure is reported at the value**: a panic, spent fuel, a capability a build
 *   refuses, a result no form holds; its trace names the function that failed.
 *
 * Rejected: a walk of the checker's own over the checked syntax (rules/computation/, deleted). It
 * computed literals, constructors and names, refused every operator and `if`, and mirrored five of
 * lowering's conversions to do it.
 */

import type { ModuleId } from '../../../program/module-ids.ts';
import { targetNames } from '../../../syntax/patterns/readings.ts';
import type { AnchoredSpan } from '../../../syntax/tree/positions.ts';
import type { CheckerContext } from '../../contexts/context.ts';
import { checkerDiagnostics } from '../../diagnostics/index.ts';
import type { CheckedBody } from '../../surface/body/checked-body.ts';
import {
  type CheckedClean,
  type ConstantFailure,
  type ValueOwner,
  valueRootOf,
} from '../../surface/declared/constants/constant-evaluator.ts';
import type { ConstantForm } from '../../surface/declared/constants/constant-form.ts';
import { literalValue } from './literal-value.ts';

/** A value to compute: what owns it, of `module`, and the checking of its expression. */
export interface ComputedValue {
  readonly owner: ValueOwner;
  readonly module: ModuleId;
  readonly body: CheckedBody;
}

/**
 * The value of `value`, read or run (the banner); undefined once a mistake it holds or reaches, or
 * its run's failure, is reported.
 */
export function computedValue(
  checker: CheckerContext,
  { owner, module, body }: ComputedValue,
  checkedClean: CheckedClean,
): ConstantForm | undefined {
  const root = valueRootOf(owner);
  const literal = literalValue(checker, root, { module, body, owner });
  if (literal !== undefined) {
    return literal;
  }
  if (!checkedClean.ownSoFar()) {
    return undefined;
  }
  const evaluation = checker.constantEvaluator.evaluate({ owner, checkedClean });
  if ('failure' in evaluation) {
    checker.report(module, failureDiagnostic(root.span, evaluation.failure));
  }
  if ('reachesMistake' in evaluation && checkedClean.reachedChecking()) {
    checker.report(module, cycleOf(owner));
  }
  return 'form' in evaluation ? evaluation.form : undefined;
}

/** The diagnostic a run's `failure` is reported by, at the value, `span`. */
function failureDiagnostic(span: AnchoredSpan, failure: ConstantFailure) {
  switch (failure.kind) {
    case 'panicked':
      return checkerDiagnostics.valuePanicked(span, failure.message, failure.trace);
    case 'refused':
      return checkerDiagnostics.valueRefused(span, failure.capability, failure.trace);
    case 'outOfFuel':
      return checkerDiagnostics.valueOutOfFuel(span, failure.trace);
    case 'unconvertible':
      return checkerDiagnostics.valueUnconvertible(span, failure.what);
    default:
      return failure satisfies never;
  }
}

/** The diagnostic of a value whose run needs code whose check waits on the value: a cycle. */
function cycleOf(owner: ValueOwner) {
  if (owner.kind === 'annotation') {
    return checkerDiagnostics.annotationCycle(owner.annotation.span);
  }
  const [name] = owner.declaration.targets.flatMap(targetNames);
  const { span } = name ?? owner.declaration;
  return checkerDiagnostics.constantCycle(span, name?.text ?? '');
}
