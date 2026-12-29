/**
 * The hand-off a rebindable program's entry begins with (§18): a call to the function bound to
 * the entry's slot, past its prologue, so it takes every parameter as the entry itself would.
 *
 * - An async function's gives a future, awaited for the value.
 * - A captured `mut` parameter is read from the cell it moved into, as it stands past the prologue.
 */

import type { Register } from '../../../../definition/operands.ts';
import { wellKnown } from '../../../../foundation/language/well-known/index.ts';
import { unreachable } from '../../../../foundation/structures/unreachable.ts';
import { kindType } from '../../../checker/types/type/functions/code-marks.ts';
import type { Type } from '../../../checker/types/type/index.ts';
import type { AnchoredSpan } from '../../../syntax/tree/positions.ts';
import { loadBehind } from '../../flow/places/parts.ts';
import { awaitFuture } from '../../flow/waits/prelude.ts';
import type { EntryContext } from '../frame-variables.ts';

/** The parameters an entry declared: their registers, and those living in a cell with its type. */
interface DeclaredParameters {
  readonly values: readonly Register[];
  readonly cells: ReadonlyMap<Register, Type>;
}

/** Writes, at `span`, the call handing `declared` to the function bound to `context`'s slot. */
export function handToBound(
  context: EntryContext,
  { values, cells }: DeclaredParameters,
  span: AnchoredSpan,
): void {
  const passed = values.map((variable) => {
    const inCell = cells.get(variable);
    return inCell === undefined
      ? variable
      : loadBehind(context, { kind: 'cell', register: variable }, inCell, span);
  });
  const { mode, result } = context.frame;
  if (mode === 'simple') {
    const given = context.tables.types.reference(result);
    context.code.rebound(span, { passed, given }, (answer) => answer);
    return;
  }
  const future =
    context.checker.wellKnownType(wellKnown.future, [
      result,
      kindType(context.checker.typeRules, mode),
    ]) ?? unreachable('The prelude has futures.');
  const given = context.tables.types.reference(future);
  context.code.rebound(span, { passed, given }, (answer) =>
    awaitFuture(context, { future: answer, type: future, mode }, span),
  );
}
