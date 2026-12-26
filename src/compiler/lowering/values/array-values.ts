/**
 * An array built of registers: the one place deciding how an array takes its items, each moved in
 * (`CodeWriter.take`: itself where it owns a value used once, else a copy), a spread's array read
 * where it stands and spliced in by the instruction. Whatever builds one, a literal, a rest
 * parameter, a synthesized body or a read of annotations, names its items and goes through here.
 */

import type { Register } from '../../../definition/operands.ts';
import type { Type } from '../../checker/types/type/index.ts';
import type { AnchoredSpan } from '../../syntax/tree/positions.ts';
import type { CodeContext } from '../context.ts';

/** An item of an array being built: a value moved in, or an array whose items are spliced in. */
export interface ArrayItem {
  readonly value: Register;
  readonly spread: boolean;
}

/** The array of `type` of `items`. */
export function arrayOf(
  { code, tables }: Pick<CodeContext, 'code' | 'tables'>,
  items: readonly ArrayItem[],
  type: Type,
  span: AnchoredSpan,
): Register {
  const dst = code.allocate(tables.types.reference(type));
  const elements = items.map(({ value, spread }) =>
    spread ? { value, spread } : { value: code.take(value, span), spread },
  );
  code.emit({ kind: 'array', span, dst, elements });
  return dst;
}
