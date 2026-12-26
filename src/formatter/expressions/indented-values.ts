/**
 * Literals written indented (spec §3.2), printed as written, but for a struct value, whose form its
 * width picks (struct-values.ts): a map or an array stays a block, as do the lines its entries
 * stand on. The printer prints one in place of its kind's bracketed form (format.ts `print`).
 *
 * - The block stands below its opening, `T:`, `new T:`, or the `=`, `return`, key or `-` its parent
 *   prints (`opened`), with nothing after the opening on its line but a comment. Its entries keep
 *   the lines they were written on, `, ` between those sharing one (§3.2), and one blank line where
 *   the source had any between two lines.
 * - An item's value written as `- key: value`, its other entries lined up with `key`, keeps that
 *   form; a block below a lone `-` stands one level deeper than the `-`; any other value, `- T:`'s
 *   block included, stands as it would after the `- `, a level deeper than its own first line.
 */

import { builders } from 'prettier/doc';
import {
  entriesOf,
  type IndentedLiteral,
  type ItemDash,
  opensBlockBelow,
} from '../../compiler/syntax/expressions/indented-literals.ts';
import { isFieldsLiteral } from '../../compiler/syntax/expressions/structs/built-types.ts';
import type { SyntaxNode } from '../../compiler/syntax/tree/index.ts';
import { unreachable } from '../../foundation/structures/unreachable.ts';
import type { Printer } from '../printer.ts';
import { entryRows, startsOnLineOf } from './entry-rows.ts';
import { structValueForms, typeHead } from './struct-values.ts';

const { align, hardline, indent } = builders;

/** The width of `- `, an item's opening, which the entries of a `- key: value` item line up past. */
const itemOpening = 2;

/** Whether `value` is the `- key: value` form: entries starting on the line of its item's `dash`. */
function keyedOnItemLine(
  printer: Printer,
  dash: ItemDash,
  value: SyntaxNode,
): value is IndentedLiteral {
  return opensBlockBelow(value) && startsOnLineOf(printer, value, dash, 'start');
}

/**
 * `opening` (`=`, `return`, a key's `:`, an item's `-`) and the value it opens: a struct value in
 * the form its width picks (struct-values.ts), else as written, a space between, but none before a
 * block on the lines below, where only a comment may follow the opening.
 */
export function opened(printer: Printer, opening: builders.Doc, value: SyntaxNode): builders.Doc {
  return (
    structValueForms(printer, opening, value) ?? [
      opening,
      opensBlockBelow(value) ? '' : ' ',
      printer.print(value),
    ]
  );
}

/**
 * `- value`, from its `dash`: a comment above the `-` stands above the item, outside the opening
 * whose width picks the value's form; one after it stays on its line.
 */
function item(printer: Printer, dash: ItemDash, value: SyntaxNode): builders.Doc {
  const above = printer.leadingOf(dash);
  const opening = [
    printer.opening(dash),
    '-',
    printer.trailingOf(dash, '-'),
    printer.closing(dash),
  ];
  if (keyedOnItemLine(printer, dash, value)) {
    const lined = align(itemOpening, rows(printer, value, hardline));
    return [above, opening, ' ', printer.withComments(value, lined)];
  }
  return [
    above,
    opensBlockBelow(value)
      ? opened(printer, opening, value)
      : [opening, ' ', align(itemOpening, printer.print(value))],
  ];
}

/** `node`'s entries on their lines (entry-rows.ts), an array's each after its `-`. */
function rows(printer: Printer, node: IndentedLiteral, newline: builders.Doc): builders.Doc {
  if (node.kind !== 'ArrayLiteral') {
    return entryRows(printer, entriesOf(node), newline);
  }
  const dashOf = (index: number) => node.dashes[index] ?? unreachable('An item without its dash.');
  return entryRows(printer, node.elements, newline, {
    startOf: (_, index) => dashOf(index),
    print: (value, index) => item(printer, dashOf(index), value),
  });
}

/** `node` as its block: `T:` or `new T:` if it names its type, its entries on the lines below. */
export function indentedLiteral(printer: Printer, node: IndentedLiteral): builders.Doc {
  return [
    opensBlockBelow(node) || !isFieldsLiteral(node) ? '' : [typeHead(printer, node), ':'],
    printer.dangling(node),
    indent([hardline, rows(printer, node, hardline)]),
  ];
}
