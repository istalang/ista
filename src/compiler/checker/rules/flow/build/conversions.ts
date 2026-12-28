/**
 * A value converted as checking fitted it (§4.2): one copy per step, each into a temporary of the
 * type it converts into, as lowering's `fittedValue` converts each; a constant converted as a
 * constant converts is the constant it gives, with no copy (constants.ts).
 */

import type { NodeOf } from '../../../../syntax/tree/node.ts';
import type { FitStep, ValueSite, WrittenFit } from '../../../surface/body/checked-fit.ts';
import type { ValueId } from '../../../surface/flow/flow-ir.ts';
import { isExact } from '../../../types/fitting/fit/index.ts';
import type { Type } from '../../../types/type/index.ts';
import type { FlowBuilder } from './builder/flow-builder.ts';
import { constantCopied } from './constants.ts';

/**
 * `value`, converted to the type expected at `site`, as checking fitted it there; as it is where
 * it doesn't fit, a mistake reported there.
 */
export function fittedAt(builder: FlowBuilder, site: ValueSite, value: ValueId): ValueId {
  const fit = builder.body.fitsAt(site);
  return fit === 'misfit' ? value : convertedBy(builder, site, value, { steps: fit });
}

/**
 * `value` converted into `type` at `site`, as checking fits a value of its type there, in the
 * view the body is read through; `value` itself where either type isn't known.
 */
export function fittedTo(
  builder: FlowBuilder,
  site: NodeOf<string>,
  value: ValueId,
  type: Type | undefined,
): ValueId {
  const from = builder.valueOf(value).type;
  if (from === undefined || type === undefined) {
    return value;
  }
  const fit = builder.inputs.checker.fitOf(from, type);
  return fit === undefined || isExact(fit)
    ? value
    : convertedBy(builder, site, value, { steps: [{ from, to: type, fit }] });
}

/**
 * `value` converted by each of `steps` at `site`; `value` itself for none. The last is of `last`
 * where given: an assignment's part, which static lifetimes relates as the part of the value it
 * was taken from (rules/lifetimes/).
 */
export function convertedBy(
  builder: FlowBuilder,
  site: NodeOf<string>,
  value: ValueId,
  { steps, last }: { readonly steps: readonly FitStep[]; readonly last?: Type | undefined },
): ValueId {
  return steps.reduce(
    (from, { to, fit }, index) =>
      copiedAs(builder, site, from, { to: index === steps.length - 1 ? (last ?? to) : to, fit }),
    value,
  );
}

/** `value` copied into a temporary of `to` at `site`, converted as `fit` says. */
export function copiedAs(
  builder: FlowBuilder,
  site: NodeOf<string>,
  value: ValueId,
  { to, fit }: { readonly to: Type | undefined; readonly fit: WrittenFit },
): ValueId {
  // A constant converted stands where it was written, as the value it was.
  const from = builder.valueOf(value);
  const written = from.kind === 'temporary' ? from.site : site;
  const constant = builder.folded(written, [value], { items: false }, ([given]) =>
    given === undefined ? undefined : constantCopied(given, fit),
  );
  if (constant !== undefined) {
    return constant;
  }
  const converted = builder.temporary(site, to);
  builder.emit({ op: 'copy', site, into: converted, from: value, fit });
  return converted;
}
