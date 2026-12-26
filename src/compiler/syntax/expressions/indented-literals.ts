/**
 * A value written as an indented block (§3.2) is the literal its entries write, built by the parser
 * (parser/grammar/expressions/literals/indented-values.ts): a struct literal of names, a map
 * literal of quoted keys, an array literal of `- item`s. So every rule of literals has one home,
 * and only what reads the text as written (the formatter, tools at a position) asks which form
 * stood there.
 *
 * How the block was written is one record on the literal (`WrittenIndented`), which a literal in
 * braces or brackets lacks:
 * - `leftOut`, the entries the block's form can't hold, which the parser reported, as the nodes
 *   they would be in a form of their own: checking reads their values alone, so tools still do.
 * - `dashes`, the `-` of every item the block wrote, held or left out: an item's node is its
 *   value, so where it starts is its dash (`entryStartsOf`).
 */

import type { SyntaxNode } from '../tree/index.ts';
import type { NodeOf } from '../tree/node.ts';
import type { ArrayLiteral, MapEntry, MapLiteral, Spread } from './collections.ts';
import { type Expression, unparenthesized } from './index.ts';
import { isFieldsLiteral } from './structs/built-types.ts';
import type {
  FieldInitializer,
  NewStructLiteral,
  StructComprehension,
  StructLiteral,
} from './structs/index.ts';

/** An entry of an indented block that the literal it writes leaves out. */
export type LeftOutEntry = FieldInitializer | MapEntry | Spread | StructComprehension | Expression;

/** The `-` opening an item of an indented block (§3.2). */
export interface ItemDash extends NodeOf<'ItemDash'> {}

/** How a literal an indented block may write was written (banner); absent in braces or brackets. */
export interface WrittenIndented {
  readonly leftOut?: readonly LeftOutEntry[];
  readonly dashes?: readonly ItemDash[];
}

/** A literal written as an indented block. */
export type IndentedLiteral = (StructLiteral | NewStructLiteral | MapLiteral | ArrayLiteral) &
  Required<WrittenIndented>;

export function isIndented(node: SyntaxNode): node is IndentedLiteral {
  return 'leftOut' in node && node.leftOut !== undefined;
}

/**
 * Whether `node` stands over no block, which the parser reported: it names no type and holds no
 * entry, so it builds nothing. It is a literal all the same, not a `Missing`: completion offers
 * the fields or keys of the value being written there.
 */
export function isBlockMissing(node: IndentedLiteral): boolean {
  return (
    node.kind === 'StructLiteral' &&
    node.type === undefined &&
    node.items.length + node.leftOut.length === 0
  );
}

/** The entries `node` holds: a struct's items, a map's entries, an array's items. */
export function entriesOf(node: IndentedLiteral): readonly SyntaxNode[] {
  switch (node.kind) {
    case 'ArrayLiteral':
      return node.elements;
    case 'MapLiteral':
      return node.entries;
    default:
      return node.items;
  }
}

/**
 * Where each entry `node`'s block wrote starts, in text order, those it leaves out among them: an
 * item at its `-`, any other entry at itself.
 */
export function entryStartsOf(node: IndentedLiteral): readonly SyntaxNode[] {
  const written = [...entriesOf(node), ...node.leftOut, ...node.dashes].toSorted(
    (first, second) => first.span.from - second.span.from,
  );
  return written.filter((_, at) => written[at - 1]?.kind !== 'ItemDash');
}

/** Whether `node` is an indented literal with no type before it: its entries open the lines below. */
export function opensBlockBelow(node: SyntaxNode): node is IndentedLiteral {
  return isIndented(node) && !(isFieldsLiteral(node) && node.type !== undefined);
}

/** The fields of a fresh anonymous value in either §3.2 spelling, including in parentheses. */
export function freshStructItems(expression: Expression): StructLiteral['items'] | undefined {
  const node = unparenthesized(expression);
  return node.kind === 'StructLiteral' && node.type === undefined ? node.items : undefined;
}
