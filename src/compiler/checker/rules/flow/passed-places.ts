/** What a call is passed (§6.1, §7.3): the parameter each argument fills, and whether a place it is passed by `&` is lent, reaching through a slot its container or handle can move (proposal 25B, rule 7). The lend rule and the summaries of lends read both alike. */

import type { FunctionDeclaration } from '../../../syntax/declarations/functions.ts';
import { parameterOfArgument } from '../../surface/calls/call-bindings.ts';
import type { Argument, FlowCall, FlowFunction, Place } from '../../surface/flow/flow-ir.ts';
import type { Passing } from '../../types/type/functions/passing.ts';

/**
 * The parameter the argument at `index` of `call` fills: as checking bound it for a function's call,
 * in order for a function value's.
 */
export function parameterFilledBy(call: FlowCall, index: number): number | undefined {
  return call.op === 'callValue' ? index : parameterOfArgument(call.call.binding).get(index);
}

/**
 * What `call` passes for its parameter at `parameter`: its argument, each a rest parameter collects
 * (§6.1), or none where the call leaves it out. A reader of values takes them all: a rest's second
 * item is kept and read out of as its first is.
 */
export function argumentsFilling(call: FlowCall, parameter: number): readonly Argument[] {
  return call.arguments.filter((_, index) => parameterFilledBy(call, index) === parameter);
}

/**
 * The one argument `call` passes for a parameter that is no rest: one taking a place by `&`, which
 * a rest never does (§6.1), or one called as a function, which a rest's array or pack is not.
 */
export function argumentFilling(call: FlowCall, parameter: number): Argument | undefined {
  return argumentsFilling(call, parameter)[0];
}

/** How a function's parameters take their arguments, as checking declared them. */
export type ParametersOf = (
  declaration: FunctionDeclaration,
) => readonly { readonly passing: Passing }[];

/**
 * How the parameter the argument at `index` of `call`, in `flow`, fills takes it: as `parametersOf`
 * says a function's does, as its type says a function value's does.
 */
export function argumentPassing(
  flow: FlowFunction,
  call: FlowCall,
  index: number,
  parametersOf: ParametersOf,
): Passing | undefined {
  const filled = parameterFilledBy(call, index);
  if (filled === undefined) {
    return undefined;
  }
  if (call.op === 'call') {
    return parametersOf(call.call.function)[filled]?.passing;
  }
  const callee = flow.values[call.callee]?.type;
  return callee?.kind === 'function' ? callee.parameters[filled]?.passing : undefined;
}

/**
 * Whether `place` reaches through an element or a handle's value: a slot its container or handle
 * can move or remove, which a call passed it by `&` is lent (proposal 25B, rule 7).
 */
export function isLentPlace(place: Place): boolean {
  return place.path.some(({ part }) => part.kind === 'element' || part.kind === 'behind');
}
