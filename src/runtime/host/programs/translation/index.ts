/**
 * A snapshot read as another program's (docs/arch/runtime.md, "Snapshots"): every number in it
 * renamed as plan.ts finds what it names, each value laid out as its type is now (values.ts), each
 * parked call moved to the same wait of the same code (frames.ts).
 *
 * - **Whole or not at all:** everything without a counterpart is gathered, then refused in one
 *   diagnostic, so nothing half-translated is ever run or written.
 * - **Objects keep their ids,** so what shared an object, a cell or a handle still does. Only what
 *   the instance still reaches is translated: an object a dropped field alone held goes with it.
 * - **The format's schema says where each object, type, instance and value is** (`renumbered`,
 *   definition/references.ts), so a field holding one is read as its schema says, with no line here.
 * - **A bare entry, constant, module or dictionary is not carried:** an entry can't be told beside
 *   an instance, which the walk would rename twice, so a field holding one needs a line of its
 *   own, as `bindings` has, and the walk refuses it until then (`rest`), where it would else keep
 *   the older program's number.
 * - **By hand is what means more than its schema:** a parked call (frames.ts), a shared struct's
 *   value, a weak reference, whose target it doesn't hold, and the context constants, kept only
 *   where the running program makes them.
 * - **What code alone can finish** is left to settle.ts: the fields a declaration computes, and what
 *   a dropped field held that disposing must see.
 */

import { renumbered } from '../../../../definition/references.ts';
import type { Legend } from '../../../../definition/run/legend.ts';
import type { Value } from '../../../../definition/values/values.ts';
import { type Handlers, handlerOf } from '../../../../foundation/structures/kind-table.ts';
import { allOf } from '../../../../foundation/structures/stated-fields.ts';
import { unreachable } from '../../../../foundation/structures/unreachable.ts';
import { Refusal } from '../../../refusal.ts';
import {
  type PersistedObject,
  type Snapshot,
  snapshotBody,
} from '../../instances/snapshot/format.ts';
import { type ObjectOf, translatedExecution } from './frames.ts';
import { planBetween } from './plan.ts';
import type { Translated } from './translated.ts';
import { ValueTranslation } from './values.ts';

/** What a snapshot keeps that its schema alone says how to read, in the order it is written. */
const carried = snapshotBody.omit({
  definition: true,
  objects: true,
  contextConstants: true,
  bindings: true,
});

/** `snapshot`, of `from`'s program, in the terms of `to`'s; refused naming all it has none of. */
export function translated(
  snapshot: Snapshot,
  from: Legend,
  to: { readonly hash: string; readonly legend: Legend },
): Translated {
  const plan = planBetween(from, to.legend);
  const values = new ValueTranslation(snapshot.objects, snapshot.serial, plan);
  const kept = {
    ...renumbered(carried, snapshot, values.renumbering),
    contextConstants: contextConstantsOf(values, snapshot),
    bindings: renumbered(snapshotBody.shape.bindings, snapshot.bindings, {
      ...values.renumbering,
      function: (target) => values.instance({ function: target })?.runs.function ?? target,
      value: values.value,
    }),
  };
  const objects: PersistedObject[] = [];
  for (let next = values.pending.pop(); next !== undefined; next = values.pending.pop()) {
    objects.push(handlerOf(translators, next)(values, next));
  }
  if (values.missing.size > 0) {
    const missing = [...values.missing].map((what) => `\n✖ ${what}`).join('');
    throw new Refusal(
      'untranslatable',
      `The instance '${snapshot.instance}' was committed by another program, which the one running can't stand for. It has no:${missing}`,
    );
  }
  return {
    snapshot: { ...kept, definition: to.hash, objects: written(objects, values.nodes) },
    unfinished: values.unfinished,
    rekeyed: values.rekeyed,
    released: [...values.released],
  };
}

/** The context constants the running program makes too; what any other holds is let go of. */
function contextConstantsOf(
  values: ValueTranslation,
  { contextConstants }: Snapshot,
): [string, Value][] {
  const kept = ({ 0: name }: readonly [string, Value]) =>
    values.found(values.plan.contextConstant(name)) !== false;
  values.leave(contextConstants.filter((each) => !kept(each)).map(([, value]) => value));
  return contextConstants.filter(kept).map(([name, value]) => [name, values.value(value)]);
}

/** `objects` and `nodes` in the order a snapshot lists them, a weak reference to one gone empty. */
function written(
  objects: readonly PersistedObject[],
  nodes: ReadonlyMap<number, Value>,
): PersistedObject[] {
  const ids = new Set(objects.map(({ id }) => id));
  const kept = objects.map((each) => {
    if (each.kind !== 'weakReference' || each.target === undefined || ids.has(each.target)) {
      return each;
    }
    const { target: _, ...empty } = each;
    return empty;
  });
  const shared = [...nodes].map(([id, value]) => ({ kind: 'node', id, value }) as const);
  return [...kept, ...shared].toSorted((first, second) => first.id - second.id);
}

/** `object` as its schema says: each object it names reached, each value and type as it is now. */
const carriedObject = (values: ValueTranslation, object: PersistedObject) =>
  renumbered(snapshotBody.shape.objects.element, object, values.renumbering);

const translators: Handlers<ValueTranslation, PersistedObject, [], PersistedObject> = {
  cell: (values, cell) => {
    const { shared } = cell;
    return shared === undefined
      ? carriedObject(values, cell)
      : renumbered(snapshotBody.shape.objects.element, cell, {
          ...values.renumbering,
          value: (value) => values.sharedValue(shared, value),
        });
  },
  future: carriedObject,
  execution: translatedExecution,
  endedCall: carriedObject,
  // What it watches isn't held by it, so not reached by it either (`written`).
  weakReference: ({ object }, { kind, id, disposed, target, whenDisposed }) =>
    allOf<ObjectOf<'weakReference'>>({
      kind,
      id,
      disposed,
      target,
      whenDisposed: whenDisposed === undefined ? undefined : object(whenDisposed),
    }),
  resource: carriedObject,
  node: () => unreachable('A node is translated by what names it.'),
};
