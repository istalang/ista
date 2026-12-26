/**
 * The mark of the function a call calls, as the call instantiates it (proposal 8, Rule 2): a mark
 * parameter (`M fn`) is what the call gave it, so `some` given an unmarked function is unmarked.
 * One reading for the call rule (resolution/applying/call-marks.ts) and for compile time, which
 * runs only an unmarked callee (rules/computation/calls.ts): a declaration's mark judged alone
 * reads every `M fn` as marked.
 */

import { type FunctionMarkLookup, markOfFunction } from '../../types/marks/function-marks.ts';
import { substitute } from '../../types/parts/substitution.ts';
import type { Type } from '../../types/type/index.ts';
import type { ResolvedCall } from './resolved-call.ts';
import { callSubstitution } from './witness-closing/index.ts';

/** The kind of the function `call` calls: a requirement's through its trait's `Self` too. */
export function markOfCall(checker: FunctionMarkLookup, call: ResolvedCall): Type {
  return substitute(
    markOfFunction(checker, call.function),
    callSubstitution(call),
    checker.typeRules,
  );
}
