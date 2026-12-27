/**
 * A value the build computes, the one way a constant's, an annotation's and a computed alias's
 * use's are (`CheckerContext.computed`): its owner's body lowered and run by the evaluator the app
 * gave, under the clean check of what the run reaches (checked-clean.ts). What it gave is reported
 * by whoever owns the value (rules/computed-values/, a use's where it is written).
 */

import type { CheckerContext } from '../../../contexts/context.ts';
import {
  type Computed,
  type ConstantEvaluator,
  type ValueOwner,
  valueBodyOf,
} from '../../../surface/declared/constants/constant-evaluator.ts';
import { checkedCleanOf } from './checked-clean.ts';

/**
 * The value `owner` owns computed by `evaluator` (`Computed`), nothing of it reported: the one way
 * a constant's, an annotation's and a computed alias's use's are. Its run may reach an entry still
 * computing beneath its own, a body being checked or a struct being laid out: it is cut there
 * (`Entries.cutting`), a member of that cycle whichever table the entry is of.
 */
export function computed(
  checker: CheckerContext,
  evaluator: ConstantEvaluator,
  owner: ValueOwner,
): Computed {
  // The entry reads its value's own checking, so a mistake there is among what it reached
  // (`ownSoFar`) and nothing of it is lowered.
  valueBodyOf(checker, owner);
  const checkedClean = checkedCleanOf(checker, owner);
  return checker.entries.cutting(
    (): Computed => {
      if (!checkedClean.ownSoFar()) {
        return undefined;
      }
      const evaluation = evaluator.evaluate({ owner, checkedClean });
      if ('reachesMistake' in evaluation) {
        // A body the run would read was being checked, its check waiting on this value.
        return checker.entries.onCycle() ? { cycle: true } : undefined;
      }
      return evaluation;
    },
    () => ({ cycle: true }),
  );
}
