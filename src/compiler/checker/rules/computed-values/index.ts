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
 * - **Nothing runs that reaches what no build can use** (§5.5, `neverRunReachedBy`): a function
 *   carrying `@CompileTime{false}` or a host's extern, reported at the value with the calls to it.
 * - **A run's failure is reported at the value**: a panic, spent fuel, a capability a build
 *   refuses, a result no form holds; its trace names the function that failed.
 *
 * Rejected: a walk of the checker's own over the checked syntax (rules/computation/, deleted). It
 * computed literals, constructors and names, refused every operator and `if`, and mirrored five of
 * lowering's conversions to do it.
 */

import type { ConstantFailure } from '../../../../foundation/language/run-failure.ts';
import type { ModuleId } from '../../../program/module-ids.ts';
import { targetNames } from '../../../syntax/patterns/readings.ts';
import type { AnchoredSpan } from '../../../syntax/tree/positions.ts';
import type { CheckerContext } from '../../contexts/context.ts';
import { checkerDiagnostics } from '../../diagnostics/index.ts';
import type { CheckedBody } from '../../surface/body/checked-body.ts';
import {
  type CheckedClean,
  type ValueOwner,
  valueRootOf,
} from '../../surface/declared/constants/constant-evaluator.ts';
import type { ConstantForm } from '../../surface/declared/constants/constant-form.ts';
import { neverRunReachedBy } from '../annotations/compile-time.ts';
import { literalValue } from './literal-value.ts';

/** A value written where its failure is reported: a constant's or an annotation's. */
type WrittenValueOwner = Exclude<ValueOwner, { kind: 'alias' }>;

/** A value to compute: what owns it, of `module`, and the checking of its expression. */
export interface ComputedValue {
  readonly owner: ValueOwner;
  readonly module: ModuleId;
  readonly body: CheckedBody;
}

/**
 * What computing `value` gave: its form, read or run (the banner); why its run gave none; that the
 * run needs code whose check waits on the value, a cycle; or nothing, a mistake it holds or
 * reaches being reported where it is.
 */
export type Computed =
  | { readonly form: ConstantForm }
  | { readonly failure: ConstantFailure }
  | { readonly cycle: true }
  | undefined;

/**
 * `value` computed (`Computed`), nothing of it reported. Its run may reach an entry still computing
 * beneath its own, a body being checked or a struct being laid out: it is cut there
 * (`Entries.cutting`), a member of that cycle whichever table the entry is of.
 */
export function computed(
  checker: CheckerContext,
  { owner, module, body }: ComputedValue,
  checkedClean: CheckedClean,
): Computed {
  const literal = literalValue(checker, valueRootOf(owner), { module, body, owner });
  if (literal !== undefined) {
    return { form: literal };
  }
  return checker.entries.cutting(
    (): Computed => {
      if (!checkedClean.ownSoFar()) {
        return undefined;
      }
      const reaches = neverRunReachedBy(checker, module, valueRootOf(owner), body);
      if (reaches !== undefined) {
        const { offence, through } = reaches;
        return {
          failure: { kind: 'neverRun', reached: offence.reached, why: offence.why, through },
        };
      }
      const evaluation = checker.constantEvaluator.evaluate({ owner, checkedClean });
      if ('reachesMistake' in evaluation) {
        return checkedClean.reachedChecking() ? { cycle: true } : undefined;
      }
      return evaluation;
    },
    () => ({ cycle: true }),
  );
}

/**
 * The value of `value`, read or run (the banner); undefined once a mistake it holds or reaches, or
 * its run's failure, is reported.
 */
export function computedValue(
  checker: CheckerContext,
  value: ComputedValue & { readonly owner: WrittenValueOwner },
  checkedClean: CheckedClean,
): ConstantForm | undefined {
  const { owner, module } = value;
  const found = computed(checker, value, checkedClean);
  if (found === undefined || 'form' in found) {
    return found?.form;
  }
  if ('failure' in found) {
    const { span } = valueRootOf(owner);
    checker.report(module, runFailureDiagnostic(span, 'this value', found.failure));
  } else if (!checker.entries.onOwnedCycle()) {
    // A cycle another table owns is said there, as a computed alias's use's is (§4.6).
    checker.report(module, cycleOf(owner));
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
    case 'neverRun': {
      const { through, reached, why } = failure;
      return checkerDiagnostics.valueReachesNeverRun(span, computing, through, reached, why);
    }
    case 'panicked':
      return checkerDiagnostics.valuePanicked(span, computing, failure.message, failure.trace);
    case 'refused':
      return checkerDiagnostics.valueRefused(span, computing, failure.capability, failure.trace);
    case 'outOfFuel':
      return checkerDiagnostics.valueOutOfFuel(span, computing, failure.trace);
    case 'unconvertible':
      return checkerDiagnostics.valueUnconvertible(span, failure.what);
    default:
      return failure satisfies never;
  }
}

/** The diagnostic of a value whose run needs code whose check waits on the value: a cycle. */
function cycleOf(owner: WrittenValueOwner) {
  if (owner.kind === 'annotation') {
    return checkerDiagnostics.annotationCycle(owner.annotation.span);
  }
  const [name] = owner.declaration.targets.flatMap(targetNames);
  const { span } = name ?? owner.declaration;
  return checkerDiagnostics.constantCycle(span, name?.text ?? '');
}
