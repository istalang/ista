/**
 * A struct value where an indented value may open (spec §3.2): after the `=` of a `const`, a `let`,
 * an assignment or a struct field's default, after `return`, after an entry's `:` or an item's
 * `-`. There the formatter picks the form by width, whichever was written: braces,
 * `Point{x: 1, y: 2}`, when the line fits a compressed form's width (../layout/compact.ts), else
 * the indented value, `Point:` and a field per line below, which builds the same struct.
 *
 * - A literal in braces moves only where its parent's position allows: one in brackets, in a body,
 *   or under a literal that keeps its braces stays in braces, broken across lines when long.
 * - Only what both forms can say moves: named fields, a spread first, a struct comprehension last.
 *   A single field given without its name keeps its braces (§3.2), and a value with a comment in it,
 *   right before it or after its last line, or, written indented, a blank line between its
 *   entries keeps the form it was written in.
 * - `struct{…}` names no type, so its indented form opens on the lines below, with nothing after
 *   the opening.
 */

import { builders } from 'prettier/doc';
import { isIndented } from '../../compiler/syntax/expressions/indented-literals.ts';
import { isFieldsLiteral } from '../../compiler/syntax/expressions/structs/built-types.ts';
import type { FieldsLiteral } from '../../compiler/syntax/expressions/structs/index.ts';
import type { SyntaxNode } from '../../compiler/syntax/tree/index.ts';
import { extentIn, parentOf } from '../../compiler/syntax/tree/traversal.ts';
import { lineStartAt } from '../../foundation/text/line-map.ts';
import { whitespaceStart } from '../comments/comments.ts';
import { bracedOrIndented } from '../layout/compact.ts';
import { hasComments, holdsComments, keepsItsLines } from '../layout/item-lines.ts';
import type { Printer } from '../printer.ts';
import { entryRows } from './entry-rows.ts';

const { join } = builders;

/**
 * `opening` and `value` in the form that fits (banner); undefined when `value` keeps its own form.
 */
export function structValueForms(
  printer: Printer,
  opening: builders.Doc,
  value: SyntaxNode,
): builders.Doc | undefined {
  if (!(isFieldsLiteral(value) && movesForm(printer, value))) {
    return;
  }
  const docs = value.items.map((entry) => printer.print(entry));
  const type = value.type === undefined ? undefined : typeHead(printer, value);
  return bracedOrIndented({
    before: opening,
    braced: [' ', type ?? 'struct', '{', join(', ', docs), '}'],
    header: type === undefined ? '' : [' ', type, ':'],
    rows: (newline) =>
      isIndented(value) ? entryRows(printer, value.items, newline) : join(newline, docs),
  });
}

/** `T` or `new T`, the head of a literal naming its type, in braces or over its block. */
export function typeHead(printer: Printer, value: FieldsLiteral): builders.Doc {
  return value.type === undefined
    ? ''
    : [value.kind === 'NewStructLiteral' ? 'new ' : '', printer.print(value.type)];
}

/** Whether `entry` is one both forms hold: a named field, a spread or a struct comprehension. */
function isNamedEntry(entry: SyntaxNode): boolean {
  return (
    entry.kind === 'FieldInitializer' ||
    entry.kind === 'Spread' ||
    entry.kind === 'StructComprehension'
  );
}

/** Whether `value` stands where either form may, and holds only what both can say (banner). */
function movesForm(printer: Printer, value: FieldsLiteral): boolean {
  const entries = value.items;
  const [first] = entries;
  const spreadsLater = entries.some((entry, index) => index > 0 && entry.kind === 'Spread');
  const comprehendsEarlier = entries.some(
    (entry, index) => index < entries.length - 1 && entry.kind === 'StructComprehension',
  );
  return (
    first !== undefined &&
    entries.every(isNamedEntry) &&
    !spreadsLater &&
    !comprehendsEarlier &&
    !hasComments(printer, value) &&
    !commentedBefore(printer, value) &&
    !keepsWrittenLines(printer, value, entries) &&
    opensIndentedValue(printer, value)
  );
}

/**
 * Whether `value`'s lines have no place in the other form: a comment in them, or, written indented,
 * a blank line between entries, which its rows print and braces wouldn't. In braces a blank line
 * means nothing, as braces print none.
 */
function keepsWrittenLines(
  printer: Printer,
  value: FieldsLiteral,
  entries: readonly SyntaxNode[],
): boolean {
  return isIndented(value) ? keepsItsLines(printer, value, entries) : holdsComments(printer, value);
}

/**
 * Whether a comment stands right before `value`, nothing but whitespace between: after its opening,
 * as `= # note` or a key's `:` above its block, where the braces would part them.
 */
function commentedBefore(printer: Printer, value: FieldsLiteral): boolean {
  const { text } = printer.tree.source;
  const before = whitespaceStart(text, extentIn(printer.tree, value).start);
  // A comment runs to its line's end, so one ending there starts on that line.
  const onItsLine = printer.commentsIn({ start: lineStartAt(text, before), end: before });
  return onItsLine.at(-1)?.span.end === before;
}

/** Whether an indented value may open where `value` stands (banner). */
function opensIndentedValue(printer: Printer, value: SyntaxNode): boolean {
  const parent = parentOf(printer.tree, value);
  switch (parent?.kind) {
    case 'VariableDeclaration':
    case 'ContextConstantDeclaration':
    case 'Return':
      return !printer.inBrackets(value);
    case 'Assignment':
      return parent.operator === '=' && !printer.inBrackets(value);
    case 'DeclaredField':
      return parentOf(printer.tree, parent)?.kind !== 'Variant';
    case 'FieldInitializer': {
      const literal = parentOf(printer.tree, parent);
      return literal !== undefined && (isIndented(literal) || isMovingLiteral(printer, literal));
    }
    case 'MapEntry':
      return isIndented(parentOf(printer.tree, parent) ?? parent);
    case 'ArrayLiteral':
      return isIndented(parent);
    default:
      return false;
  }
}

/** Whether `node` is a literal in braces that moves form, so its fields may move theirs. */
function isMovingLiteral(printer: Printer, node: SyntaxNode): boolean {
  return isFieldsLiteral(node) && movesForm(printer, node);
}
