/**
 * The parameters a flow takes (§6.1), as checked: a named one is its variable; one written as a
 * pattern is an argument of its type, taken apart into the names it binds.
 *
 * A root states the parameters its flow takes, each with its position in its function's list
 * (`TakenParameter`), and one binding serves them all:
 * - **A function's code takes each of its parameters** (`eachTaken`): a body's, a lambda's or a
 *   local function's, which holds them all from its entry to its end.
 * - **A default's value takes, of the parameters before it, the ones it reads**, which checking
 *   knows as it types the default (constructs/declarations/functions/default-reads.ts). A call
 *   leaving the parameter out runs the default with all of those before it, but a struct of n
 *   fields typed by their defaults has n such flows: each taking every field before it made
 *   whatever reads a flow's inputs (its liveness, its lifetimes, its holders) cost the fields
 *   squared.
 * - **A parameter of no value stops the flow taking it** at its entry, in the instantiation that
 *   finds it so (`stopPastNoValue`). One a default doesn't read stops nothing of it: no call runs
 *   the default without a value for that parameter, and the default reads nothing of it.
 */

import type { NestedParameter } from '../../../check.ts';
import type { FlowBuilder } from './builder/flow-builder.ts';
import { bindTargets } from './parts.ts';

/** A parameter a root's flow takes, and its position in its function's list. */
export interface TakenParameter {
  readonly index: number;
  readonly parameter: NestedParameter;
}

/** Each of `parameters`, a function's whole list, taken at its place in it. */
export function eachTaken(parameters: readonly NestedParameter[]): readonly TakenParameter[] {
  return parameters.map((parameter, index) => ({ index, parameter }));
}

/** Takes each of `parameters` at the flow's entry, in order. */
export function bindParameters(builder: FlowBuilder, parameters: readonly TakenParameter[]): void {
  for (const { index, parameter } of parameters) {
    const { node, type } = parameter;
    const entity = node.name === undefined ? undefined : builder.entityOf(node.name);
    const value = entity === undefined ? builder.temporary(node, type) : builder.variable(entity);
    builder.parameters.push({ index, value });
    builder.stopPastNoValue(value);
    if (node.pattern !== undefined) {
      bindTargets(builder, node, value);
    }
  }
}
