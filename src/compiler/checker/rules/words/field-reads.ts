/**
 * A parameter used only for its fields (§6.1): the third way out of a kept plain parameter, beside
 * `esc` and a `clone`. Where a body reads nothing of a parameter but fields no keep follows, in
 * itself and in the closures capturing it, the keep the summaries found is a closure's capture of
 * the whole value (capture is per variable, §6.4), and reading those fields into constants first
 * leaves the closure nothing of the parameter to keep.
 *
 * Conservative on purpose, so the offer is made only where taking it ends the report: any other use
 * (the parameter passed, returned, written or bound to another name, a part read by anything but a
 * field's name) answers no, and so does a field a keep follows, a list's say, whose constant the
 * closure would keep in its turn.
 *
 * Rejected: capturing only the fields a closure reads (docs/work/todo-backlog/design.md, D2), a
 * second shape of capture for checking, flow and frames to carry.
 */

import { operationsOf } from '../../surface/flow/flow-graph.ts';
import type { FlowFunction, Operation, ValueId } from '../../surface/flow/flow-ir.ts';
import type { Type } from '../../types/type/index.ts';
import { withNestedFlows } from '../flow/function-code.ts';
import { readsOfBound } from './bound-to.ts';

/** Whether keeping a value of a type is a keep the words' rule reports. */
type FollowsKeeps = (type: Type) => boolean;

/** The fields a flow reads of a value, and whether a closure captured it to read them. */
interface FieldReads {
  readonly fields: readonly string[];
  readonly captured: boolean;
}

/**
 * A field to name in the offer to read `parameter`'s fields first: one `flow` reads, where a
 * closure captures the parameter and nothing is read of it but such fields (the banner), and whose
 * name is free for the constant offered; none where each is taken, the offer being an example.
 */
export function fieldToReadFirst(
  flow: FlowFunction,
  parameter: ValueId,
  follows: FollowsKeeps,
): string | undefined {
  const reads = fieldReadsOf(flow, parameter, follows);
  if (reads?.captured !== true) {
    return undefined;
  }
  const taken = namesIn(flow);
  return reads.fields.find((field) => !taken.has(field));
}

/**
 * The names `flow` and the closures it makes use: each variable or constant they declare or read,
 * and each function they call, which a constant by its name would hide.
 */
function namesIn(flow: FlowFunction): ReadonlySet<string> {
  const flows = withNestedFlows([flow]);
  const values = flows
    .flatMap(({ values: each }) => each)
    .flatMap((value) => (value.kind === 'temporary' ? [] : [value.entity.name.text]));
  const called = flows
    .flatMap(operationsOf)
    .flatMap((operation) =>
      operation.op === 'call' && operation.call.kind === 'function'
        ? [operation.call.function.name.text]
        : [],
    );
  return new Set([...values, ...called]);
}

/**
 * What `flow` reads of `value`, if only fields no keep follows; undefined where it uses it whole:
 * under another variable's name, by its block's exit (tested or returned), or by any operation but
 * a field's read and a closure's capture.
 */
function fieldReadsOf(
  flow: FlowFunction,
  value: ValueId,
  follows: FollowsKeeps,
): FieldReads | undefined {
  const { holders, named, reads } = readsOfBound(flow, value);
  const each = reads.map(({ value: name, operation }) =>
    operation === undefined ? undefined : readBy(flow, operation, { name, named, follows }),
  );
  return holders.size > 1 || each.includes(undefined) ? undefined : joined(each);
}

/** The fields several reads read together, a capture among them if any is one. */
function joined(reads: readonly (FieldReads | undefined)[]): FieldReads {
  return {
    fields: reads.flatMap((read) => read?.fields ?? []),
    captured: reads.some((read) => read?.captured === true),
  };
}

/** What `operation` reads of the value it reads as `name`: `fieldReadsOf`'s answer for one read. */
function readBy(
  flow: FlowFunction,
  operation: Operation,
  {
    name,
    named,
    follows,
  }: {
    readonly name: ValueId;
    readonly named: ReadonlySet<ValueId>;
    readonly follows: FollowsKeeps;
  },
): FieldReads | undefined {
  switch (operation.op) {
    case 'copy':
      return named.has(operation.into) ? noFields : undefined;
    case 'read': {
      const { part, into } = operation;
      const type = flow.values[into]?.type;
      return part.kind === 'step' &&
        typeof part.step === 'object' &&
        part.step.kind === 'field' &&
        type !== undefined &&
        !follows(type)
        ? { fields: [part.step.name], captured: false }
        : undefined;
    }
    case 'make': {
      const { made, parts } = operation;
      if (made.kind !== 'closure') {
        return undefined;
      }
      const captures = parts.flatMap((part, at) =>
        part === name ? [made.function.captures[at]] : [],
      );
      const inner = captures.map((capture) =>
        capture === undefined ? undefined : fieldReadsOf(made.function, capture, follows),
      );
      return inner.includes(undefined) ? undefined : { ...joined(inner), captured: true };
    }
    default:
      return undefined;
  }
}

const noFields: FieldReads = { fields: [], captured: false };
