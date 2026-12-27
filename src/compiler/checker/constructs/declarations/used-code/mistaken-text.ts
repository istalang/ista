/**
 * The errors a module's parse, its imports and its names hold, by the top-level item each stands in: what
 * checking the item doesn't report again, so whoever judges one item alone
 * (used-code/index.ts, constants/checked-clean.ts) asks here. One in no item, such as an
 * import's, is every item's, since nothing says what the module holds then. And which of the
 * notes checking made are errors, for the same askers: what counts as one is said once.
 */

import { isError } from '../../../../../foundation/diagnostics/diagnostic.ts';
import type { ModuleId } from '../../../../program/module-ids.ts';
import type { Declaration } from '../../../../syntax/declarations/index.ts';
import type { CheckerContext, CheckerNote } from '../../../contexts/context.ts';
import { itemAt } from '../../../contexts/passes/holding-item.ts';

/** An error of a module's text: the item it stands in, and where it starts. */
export interface TextMistake {
  readonly item: Declaration | undefined;
  readonly start: number;
}

export function textMistakesIn(
  { inputs, bindings }: Pick<CheckerContext, 'inputs' | 'bindings'>,
  module: ModuleId,
): readonly TextMistake[] {
  const tree = inputs.treeOf(module);
  const reported = [...tree.diagnostics, ...bindings.diagnosticsOf(module)]
    .filter(isError)
    .map(({ span }) => span.start);
  return [...reported, ...inputs.unloadedImportsIn(module)].map((start) => ({
    item: itemAt(tree, start),
    start,
  }));
}

/** Whether one of `mistakes`, its module's, is `item`'s. */
export function isMistakenText(mistakes: readonly TextMistake[], item: Declaration): boolean {
  return mistakes.some((each) => each.item === undefined || each.item === item);
}

/** Whether `note` is an error reported. */
export function isErrorNote(note: CheckerNote): boolean {
  return note.kind === 'diagnostic' && isError(note.diagnostic);
}
