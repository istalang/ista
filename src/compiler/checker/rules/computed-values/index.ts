/**
 * A value the build computes (§5.1): a top-level constant's and an annotation's, one way. Its
 * whole expression is the body of a function of no parameters, lowered and run by the program's
 * evaluator (`CheckerContext.computed`), and what the run gave is read back as a form; the checker builds
 * no value of its own, so compile time and run time can't disagree on what an expression gives.
 * What a flow folds is no such value: a collection of constants written in code that runs, one
 * constant of its flow (../flow/build/builder/constants.ts), which nothing here reads.
 *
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
 * lowering's conversions to do it. And a reader of literal syntax alone before the run (deleted):
 * it mirrored three, to save the 4 ms a value's run takes and the start of the runner's thread,
 * which starts with the command now (docs/work/compile-time-functions/research/p21-measurement.md).
 */

import type { ConstantFailure } from '../../../../foundation/language/failures/run-failure.ts';
import { targetNames } from '../../../syntax/patterns/readings.ts';
import type { AnchoredSpan } from '../../../syntax/tree/positions.ts';
import type { CheckerContext } from '../../contexts/context.ts';
import { checkerDiagnostics } from '../../diagnostics/index.ts';
import {
  type ValueOwner,
  valueModuleOf,
  valueRootOf,
} from '../../surface/declared/constants/constant-evaluator.ts';
import type { ConstantForm } from '../../surface/declared/constants/constant-form.ts';

/** A value written where its failure is reported: a constant's or an annotation's. */
type WrittenValueOwner = Exclude<ValueOwner, { kind: 'alias' }>;

/** The value `owner` owns; undefined once a mistake it holds or reaches, or its run's failure, is reported. */
export function computedValue(
  checker: CheckerContext,
  owner: WrittenValueOwner,
): ConstantForm | undefined {
  const found = checker.computed(owner);
  if (found === undefined || 'form' in found) {
    return found?.form;
  }
  const module = valueModuleOf(checker, owner);
  if ('failure' in found) {
    const { span } = valueRootOf(owner);
    checker.report(module, runFailureDiagnostic(span, 'this value', found.failure));
  } else if (!checker.entries.onOwnedCycle()) {
    // A cycle another table owns is said there, as a computed alias's use's is (§4.6).
    checker.report(module, valueCycle(owner));
  }
  return undefined;
}

/** The diagnostic a run's `failure` computing `computing` is reported by, at `span`. */
export function runFailureDiagnostic(
  span: AnchoredSpan,
  computing: string,
  failure: ConstantFailure,
) {
  switch (failure.kind) {
    case 'panicked':
      return checkerDiagnostics.valuePanicked(span, computing, failure.message, failure.trace);
    case 'refused':
      return checkerDiagnostics.valueRefused(span, computing, failure.called, failure.trace);
    case 'outOfFuel':
      return checkerDiagnostics.valueOutOfFuel(span, computing, failure.trace);
    case 'unconvertible':
      return checkerDiagnostics.valueUnconvertible(span, failure.what);
    default:
      return failure satisfies never;
  }
}

/** The diagnostic of a value whose run needs code whose check waits on the value: a cycle. */
export function valueCycle(owner: WrittenValueOwner) {
  if (owner.kind === 'annotation') {
    return checkerDiagnostics.annotationCycle(owner.annotation.span);
  }
  const [name] = owner.declaration.targets.flatMap(targetNames);
  const { span } = name ?? owner.declaration;
  return checkerDiagnostics.constantCycle(span, name?.text ?? '');
}
