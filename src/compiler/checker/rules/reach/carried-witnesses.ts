/**
 * The calls a value's witnesses make once it is in an `any` (§8.3): a call through the `any` runs
 * them wherever it is made, so the code putting the value in reaches them, as it reaches a call it
 * writes. Asked by every rule over what code reaches: what an instantiation makes anew (index.ts),
 * the instantiations no call resolves (unwritten-instantiations.ts), and what the witnesses do
 * with their arguments (../lifetimes/).
 */

import type { Checker } from '../../check.ts';
import { functionCallsWithin } from '../../surface/calls/call-walks.ts';
import type { FunctionCall } from '../../surface/calls/resolved-call.ts';
import { type Conversion, witnessesPutIn } from '../../types/fitting/any-conversions.ts';

/**
 * The calls the witnesses `conversion` puts into its `any` make, each with the calls it makes of
 * its own witnesses; undefined where some can't be named here (`witnessesPutIn`).
 */
export function callsPutIn(
  rules: Pick<Checker, 'traitObjects'>,
  conversion: Conversion,
): readonly FunctionCall[] | undefined {
  return witnessesPutIn(rules, conversion)?.flatMap(({ witness }) =>
    witness.kind === 'call' && witness.call.kind === 'function'
      ? functionCallsWithin(witness.call)
      : [],
  );
}
