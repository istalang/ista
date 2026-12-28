/**
 * What a generic function's code holds that an instantiation may fail, judged where the
 * instantiation is written: one kind of item (../expansion/closed-over-uses.ts) with what fails
 * of it and the diagnostic saying so. Each kind is a description (any-entries.ts, any-reads.ts,
 * narrowed-traits.ts) and is judged here, so how an item is read at an instantiation, and that
 * the first failing one is reported, is said once.
 */

import type { Diagnostic } from '../../../../../foundation/diagnostics/diagnostic.ts';
import { declaredFunctionName } from '../../../../syntax/declarations/field-defaults.ts';
import type { AnchoredSpan } from '../../../../syntax/tree/positions.ts';
import type { ClosedUses, FunctionItems, Instance } from '../expansion/closed-over-uses.ts';

/** What an instantiation fails, said at the site making it. */
export type Problem = (at: AnchoredSpan) => Diagnostic<AnchoredSpan>;

/** One kind of item, and how an instantiation fails it. */
export interface InstantiatedItems<Item> extends FunctionItems<Item> {
  /** The two types the diagnostic names, where `item`, at an instantiation, fails. */
  readonly failing: (item: Item) => readonly [string, string] | undefined;
  readonly diagnostic: (
    at: AnchoredSpan,
    declaration: string,
    ...failing: readonly [string, string]
  ) => ReturnType<Problem>;
}

/** That the first of `items` an instance reaches fails, as a diagnostic at its site. */
export function problemOf<Item extends object>(
  closed: ClosedUses,
  items: InstantiatedItems<Item>,
): (instance: Instance) => Problem | undefined {
  const reached = closed.over(items);
  return (instance): Problem | undefined => {
    const name = declaredFunctionName(instance.function);
    for (const item of reached(instance)) {
      const failing = items.failing(item);
      if (failing !== undefined) {
        return (at) => items.diagnostic(at, name, ...failing);
      }
    }
    return undefined;
  };
}
