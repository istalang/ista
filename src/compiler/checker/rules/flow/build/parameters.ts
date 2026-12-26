/**
 * The parameters a flow takes (§6.1), as checked: a named one is its variable; one written as a
 * pattern is an argument of its type, taken apart into the names it binds.
 *
 * - **A function's code takes each of its parameters** (`bindParameters`): a body's, a lambda's or
 *   a local function's, which holds them all from its entry to its end.
 * - **A default's value takes, of the parameters before it, the ones it reads**
 *   (`offerParameters`). A call leaving the parameter out runs the default with all of those
 *   before it, but a struct of n fields typed by their defaults has n such flows: each taking
 *   every field before it made whatever reads a flow's inputs (its liveness, its lifetimes, its
 *   holders) cost the fields squared. A named one is taken if the flow came to name its variable;
 *   one written as a pattern at the entry, which writes the names it binds.
 * - **A parameter of no value stops a flow** at its entry, in the instantiation that finds it so
 *   (`stopPastNoValue`): one before a default stops it too, read by it or not, since no call runs
 *   the default without a value for it.
 * - What a list of parameters offers is read off it once (`offeredBy`), and each default's flow
 *   asks only its own share: the list is the one every default of a function sees
 *   (constructs/declarations/functions/parameters.ts `defaultsBody`).
 */

import type { VariableEntity } from '../../../../binder/entities/variables.ts';
import type { NestedParameter } from '../../../check.ts';
import { holdsNoValue } from '../../../types/algebra/questions.ts';
import type { FlowBuilder } from './builder/flow-builder.ts';
import { bindTargets } from './parts.ts';

/** Takes each of `parameters`, in order, each at its place among them. */
export function bindParameters(builder: FlowBuilder, parameters: readonly NestedParameter[]): void {
  for (const [index, { node, type }] of parameters.entries()) {
    const entity = node.name === undefined ? undefined : builder.entityOf(node.name);
    const value = entity === undefined ? builder.temporary(node, type) : builder.variable(entity);
    builder.parameters.push({ index, value });
    builder.stopPastNoValue(value);
    if (node.pattern !== undefined) {
      bindTargets(builder, node, value);
    }
  }
}

/** What a list of parameters offers the defaults among it (the banner). */
export interface OfferedParameters {
  /** The place of each one that is a variable alone, by that variable. */
  readonly named: ReadonlyMap<VariableEntity, number>;
  /** The places of those written as patterns, in order. */
  readonly patterns: readonly number[];
  /** The place of the first one of no value, in an instantiation; undefined where each has one. */
  readonly firstOfNoValue: number | undefined;
}

/** What `parameters` offer a default among them, read as `builder`'s body is. */
export function offeredBy(
  builder: FlowBuilder,
  parameters: readonly NestedParameter[],
): OfferedParameters {
  const named = new Map<VariableEntity, number>();
  const patterns: number[] = [];
  const instance = builder.body.substitution.size > 0;
  const rules = builder.inputs.checker.typeRules;
  let firstOfNoValue: number | undefined;
  for (const [index, { node, type }] of parameters.entries()) {
    const entity = node.name === undefined ? undefined : builder.entityOf(node.name);
    if (node.pattern !== undefined) {
      patterns.push(index);
    } else if (entity !== undefined) {
      named.set(entity, index);
    }
    if (instance && firstOfNoValue === undefined && holdsNoValue(type, rules)) {
      firstOfNoValue = index;
    }
  }
  return { named, patterns, firstOfNoValue };
}

/** A default's share of its function's parameters: the first `before`, of what they all offer. */
export interface ParameterOffer {
  readonly before: number;
  readonly offered: OfferedParameters;
}

/**
 * What `build` gives, building the flow of a default's value, which takes those of the first
 * `before` of `parameters` it reads (the banner).
 */
export function readingParameters<Result>(
  builder: FlowBuilder,
  parameters: readonly NestedParameter[],
  { before, offered }: ParameterOffer,
  build: () => Result,
): Result {
  const { firstOfNoValue } = offered;
  let stopped = firstOfNoValue === undefined || firstOfNoValue >= before;
  const stopFrom = (index: number) => {
    if (!stopped && firstOfNoValue !== undefined && firstOfNoValue <= index) {
      builder.end({ kind: 'stop' });
      stopped = true;
    }
  };
  for (const index of offered.patterns) {
    const parameter = parameters[index];
    if (index >= before || parameter === undefined) {
      break;
    }
    const { node, type } = parameter;
    const entity = node.name === undefined ? undefined : builder.entityOf(node.name);
    const value = entity === undefined ? builder.temporary(node, type) : builder.variable(entity);
    builder.parameters.push({ index, value });
    stopFrom(index);
    bindTargets(builder, node, value);
  }
  stopFrom(before - 1);
  const result = build();
  for (const [entity, value] of builder.variables) {
    const index = offered.named.get(entity);
    if (index !== undefined && index < before) {
      builder.parameters.push({ index, value });
    }
  }
  builder.parameters.sort((first, second) => first.index - second.index);
  return result;
}
