/**
 * How a use of a computed alias that names no type is reported where it is written (§4.6): a
 * run's failure by the code every value the build computes fails with (rules/computed-values/),
 * the use and its call in place of "this value"; a result outside the bound and a cycle by their
 * own.
 */

import type { Expression } from '../../../../syntax/expressions/index.ts';
import type { AnchoredSpan } from '../../../../syntax/tree/positions.ts';
import { checkerDiagnostics } from '../../../diagnostics/index.ts';
import { runFailureDiagnostic } from '../../../rules/computed-values/index.ts';
import { typeText } from '../../../types/text/type-text.ts';
import type { ComputedAlias } from '../../../types/type/computed/computed-aliases.ts';
import type { ComputingFailure } from '../../../types/type/error-type.ts';

/**
 * The diagnostic reporting at `at` that computing the use spelled `use`, of `alias`, failed as
 * `why`: each names the use, which gives the type arguments, and the function called.
 */
export function computingFailure(
  at: AnchoredSpan,
  use: string,
  alias: ComputedAlias,
  why: ComputingFailure,
) {
  const called = `'${calleeText(alias.type.callee)}'`;
  switch (why.kind) {
    case 'outsideBound':
      return checkerDiagnostics.computedOutsideBound(
        at,
        use,
        called,
        typeText(why.result),
        why.bound,
      );
    case 'notSimple':
      return checkerDiagnostics.computedNotSimple(at, use, called, typeText(why.result));
    case 'cycle':
      // The function's own entry is the path's first link wherever the run got to it.
      return checkerDiagnostics.computedCycle(
        at,
        use,
        why.links[0] === called ? why.links : [called, ...why.links],
      );
    default:
      return runFailureDiagnostic(at, `'${use}' by ${called}`, why);
  }
}

/** The name `callee` calls a function by, as written: `keysOf`, `orm.keysOf`, `Keys.of`. */
function calleeText(callee: Expression): string {
  switch (callee.kind) {
    case 'TypeApplication':
      return calleeText(callee.target);
    case 'MemberAccess':
      return `${calleeText(callee.target)}.${callee.member.text}`;
    case 'Identifier':
      return callee.text;
    default:
      return 'the call';
  }
}
