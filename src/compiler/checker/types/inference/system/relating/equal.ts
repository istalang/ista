/**
 * Equality while inferring (§8.1): where a value must have a type exactly (invariant, `&`, a
 * spread's items, a pack, a witness), a declared type and a given one must be the very same, and
 * each variable the declared one holds is bound to what stands in its place (../../infer.ts). The
 * matching is ../../../fitting/fit/exact.ts's, which the `exactly` relation shares; what is
 * inference's own is here:
 *
 * - A union's member holding variables that the given members leave nothing for is found
 *   elsewhere, so `none` given for a `T?` leaves `T` open; members that pair several ways tell
 *   nothing yet, judged once the variables are found elsewhere or written, so a call finding none
 *   asks for its type arguments (§8.1).
 * - A type standing for what its parameters make it (an associated type, a field, keys, a mapped
 *   type, a type `match`) tells nothing while one is to be found: not yet (Rule 2), matched as it
 *   is once the variables settle. A meet or a difference over one equates its parts holding one
 *   with the given type, then waits alike (through-parts.ts).
 * - Two types holding no variable are the same where one stands as the other invariantly
 *   (`standsAsIs`).
 */

import { type AsIsRules, standsAsIs } from '../../../fitting/as-is.ts';
import { exactly } from '../../../fitting/fit/exact.ts';
import type { UnfoldingPairs } from '../../../identity/unfolding-pairs.ts';
import { openKeysIn } from '../../../parts/type-parts.ts';
import {
  type Answer,
  answerFor,
  mayHold,
  noAnswer,
  pendingAnswer,
  yesAnswer,
} from '../../../type/answers.ts';
import type { OpenKey, Type } from '../../../type/index.ts';
import { relatedThroughParts, waitsOnFinding } from './through-parts.ts';

/** What matching for equality needs of the inference it serves. */
export interface Equating {
  /** The program's rules, which decide two types holding no variable (`standsAsIs`). */
  readonly fitting: AsIsRules;
  readonly unfolding: UnfoldingPairs;
  readonly isUnknown: (parameter: OpenKey) => boolean;
  /** Binds `parameter` exactly to `type`; whether its bounds agree. */
  readonly bind: (parameter: OpenKey, type: Type) => boolean;
  /** Notes the variables `declared` mentions, the error type given where it stands. */
  readonly meetError: (declared: Type) => void;
  /** Whether `probe` holds, undoing what it bound either way. */
  readonly trial: (probe: () => boolean) => boolean;
}

/**
 * Whether `declared` and `given` are the same type, binding the variables either holds: not yet
 * where a type standing for what its parameters make it holds one still to be found.
 */
export function equalTypes(declared: Type, given: Type, equating: Equating): Answer {
  const { fitting, isUnknown } = equating;
  const holdsUnknown = (type: Type) => openKeysIn(type).some(isUnknown);
  return exactly(declared, given, {
    rules: fitting,
    unfolding: equating.unfolding,
    isVariable: isUnknown,
    bind: (variable, type) => answerFor(equating.bind(variable, type)),
    meetError: equating.meetError,
    same: (pattern, type) => {
      if (givesNothing(pattern)) {
        return pendingAnswer;
      }
      return holdsUnknown(pattern) || holdsUnknown(type)
        ? undefined
        : answerFor(standsAsIs(type, pattern, fitting));
    },
    // A type computed from a variable not found yet reduces only once that is found.
    waits: (pattern, _type, related) =>
      relatedThroughParts(pattern, isUnknown, related) ??
      (waitsOnFinding(pattern, isUnknown) ? pendingAnswer : undefined),
    probed: (probe) => {
      let answer: Answer = noAnswer;
      equating.trial(() => {
        answer = probe();
        return mayHold(answer, 'holds');
      });
      return answer;
    },
    nothingLeft: yesAnswer,
    severalWays: () => pendingAnswer,
  });
}

/**
 * Whether inference learns nothing from `declared`: a type written as an associated type
 * (`Field<T>.Data`), which inference never looks through (§8.1); a value is still fitted to it.
 */
export function givesNothing(declared: Type): boolean {
  return declared.alias?.kind === 'associated';
}
