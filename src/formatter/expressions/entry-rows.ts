/**
 * The entries of an indented value on the lines they were written on (spec §3.2): `, ` between those
 * sharing one, and one blank line where the source had any between two lines.
 */

import { builders } from 'prettier/doc';
import type { SyntaxNode } from '../../compiler/syntax/tree/index.ts';
import { extentIn } from '../../compiler/syntax/tree/traversal.ts';
import { lineMapOf } from '../../foundation/text/line-map.ts';
import { blankBetween } from '../layout/item-lines.ts';
import type { Printer } from '../printer.ts';

const { join } = builders;

/** How an entry is read as written: the node it starts at, and its doc. */
export interface EntryForm {
  readonly startOf: (entry: SyntaxNode, index: number) => SyntaxNode;
  readonly print: (entry: SyntaxNode, index: number) => builders.Doc;
}

/**
 * `entries` on the lines they were written on, `newline` between two lines: a hard line, or one
 * that breaks no group, for a form only a broken group prints. An entry starts at itself and
 * prints as its node does, unless `form` says otherwise, as an item after its `-` does.
 */
export function entryRows(
  printer: Printer,
  entries: readonly SyntaxNode[],
  newline: builders.Doc,
  form: EntryForm = { startOf: (entry) => entry, print: (entry) => printer.print(entry) },
): builders.Doc {
  const rows: number[][] = [];
  entries.forEach((entry, index) => {
    const row = rows.at(-1);
    const last = entries[row?.at(-1) ?? -1];
    if (
      row !== undefined &&
      last !== undefined &&
      sharesLine(printer, last, form.startOf(entry, index))
    ) {
      row.push(index);
    } else {
      rows.push([index]);
    }
  });
  return rows.map((row, at) => {
    const printed = join(
      ', ',
      row.map((index) => form.print(entries[index] as SyntaxNode, index)),
    );
    const above = entries[rows[at - 1]?.at(-1) ?? -1];
    const first = entries[row[0] ?? -1];
    if (above === undefined || first === undefined) {
      return printed;
    }
    const start = form.startOf(first, row[0] ?? 0);
    return [newline, blankBetween(printer, above, start) ? newline : '', printed];
  });
}

/** Whether `next` starts on the line `entry` ends on: written after it, `,` between. */
function sharesLine(printer: Printer, entry: SyntaxNode, next: SyntaxNode): boolean {
  return startsOnLineOf(printer, next, entry, 'end');
}

/**
 * Whether `node` was written starting on the line `other` starts or ends on (`end`), comments
 * left out; never where the printed text keeps no written lines (`Printer.keepsWrittenLines`).
 */
export function startsOnLineOf(
  printer: Printer,
  node: SyntaxNode,
  other: SyntaxNode,
  end: 'start' | 'end',
): boolean {
  const lineAt = (offset: number) => lineMapOf(printer.tree.source).positionAt(offset).line;
  return (
    printer.keepsWrittenLines &&
    lineAt(extentIn(printer.tree, other)[end]) === lineAt(extentIn(printer.tree, node).start)
  );
}
