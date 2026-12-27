/**
 * The calls a value's witnesses make once it is in an `any` (§8.3): a call through the `any` runs
 * them wherever it is made, so the code putting the value in reaches them, as it reaches a call it
 * writes. Asked by every rule over what code reaches: what an instantiation makes anew (index.ts),
 * the instantiations no call resolves (unwritten-instantiations.ts), and what the witnesses do
 * with their arguments (../lifetimes/).
 */

import type { Checker } from '../../check.ts';
import { functionCallsWithin, type ReachedCall } from '../../surface/calls/call-walks.ts';
import type { FunctionCall } from '../../surface/calls/resolved-call.ts';
import {
  type Conversion,
  type SitedConversion,
  witnessesPutIn,
} from '../../types/fitting/any-conversions.ts';

/** A witness a value carries into an `any`, and every call it makes of its own witnesses. */
export interface CarriedWitness {
  /** The witness's own call, taking the value as its receiver. */
  readonly witness: FunctionCall;
  /** It and the calls it makes of its own witnesses. */
  readonly calls: readonly FunctionCall[];
}

/**
 * The witnesses `conversion` puts into its `any` that are declared functions, each with the calls
 * it makes; undefined where some can't be named here (`witnessesPutIn`).
 */
export function witnessCallsPutIn(
  rules: Pick<Checker, 'traitObjects'>,
  conversion: Conversion,
): readonly CarriedWitness[] | undefined {
  return witnessesPutIn(rules, conversion)?.flatMap(({ witness }) =>
    witness.kind === 'call' && witness.call.kind === 'function'
      ? [{ witness: witness.call, calls: functionCallsWithin(witness.call) }]
      : [],
  );
}

/**
 * The calls the witnesses `conversion` puts into its `any` make, each with the calls it makes of
 * its own witnesses; undefined where some can't be named here (`witnessesPutIn`).
 */
export function callsPutIn(
  rules: Pick<Checker, 'traitObjects'>,
  conversion: Conversion,
): readonly FunctionCall[] | undefined {
  return witnessCallsPutIn(rules, conversion)?.flatMap(({ calls }) => calls);
}

/** A call a witness makes, at the site its value is put into an `any`. */
type CarriedAt = ReachedCall & { readonly call: FunctionCall };

/**
 * The calls the witnesses a conversion carries make, at its site: none where some can't be named
 * here, which the function's callers name (`witnessesPutIn`).
 */
export function carriedBy(
  rules: Pick<Checker, 'traitObjects'>,
  { site, conversion }: SitedConversion,
): readonly CarriedAt[] {
  return (callsPutIn(rules, conversion) ?? []).map((call) => ({ site, call }));
}
