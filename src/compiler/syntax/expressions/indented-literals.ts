/**
 * A value written as an indented block (§3.2) is the literal its entries write, built by the parser
 * (parser/grammar/expressions/literals/indented-values.ts): a struct literal of names, a map
 * literal of quoted keys, an array literal of `- item`s. So every rule of literals has one home,
 * and only what reads the text as written (the formatter, tools at a position) asks which form
 * stood there.
 *
 * - `leftOut` is the mark: a literal written in braces or brackets has none. An array's items keep
 *   their `-` beside them (`ArrayLiteral.dashes`), which no value's node covers.
 * - It holds the entries the block's form can't hold, which the parser reported, as the nodes they
 *   would be in a form of their own: checking reads their values alone, so tools still do.
 */

import type { SyntaxNode } from '../tree/index.ts';
import type { ArrayLiteral, MapEntry, MapLiteral, Spread } from './collections.ts';
import { type Expression, unparenthesized } from './index.ts';
import type {
  FieldInitializer,
  NewStructLiteral,
  StructComprehension,
  StructLiteral,
} from './structs/index.ts';

/** An entry of an indented block that the literal it writes leaves out. */
export type LeftOutEntry =
  | FieldInitializer
  | MapEntry
  | Spread
  | StructComprehension
  | Expression;

/** What a literal an indented block may write holds of the block (banner). */
export interface WrittenIndented {
  readonly leftOut?: readonly LeftOutEntry[];
}

/** A literal written as an indented block. */
export type IndentedLiteral = (StructLiteral | NewStructLiteral | MapLiteral | ArrayLiteral) & {
  readonly leftOut: readonly LeftOutEntry[];
};

export function isIndented(node: SyntaxNode): node is IndentedLiteral {
  return 'leftOut' in node && node.leftOut !== undefined;
}

/**
 * Whether `node` stands over no block, which the parser reported: it names no type and holds no
 * entry, so it builds nothing. Tools still read it, as the value being written there.
 */
export function isBlockMissing(node: IndentedLiteral): boolean {
  return (
    node.kind === 'StructLiteral' &&
    node.type === undefined &&
    node.items.length + node.leftOut.length === 0
  );
}

/** The entries `node` holds, as its block wrote them: a struct's items, a map's entries, an array's items. */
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

/** Where each entry of `node` starts in the text: an array's item at its `-`. */
export function entryStartsOf(node: IndentedLiteral): readonly SyntaxNode[] {
  return node.kind === 'ArrayLiteral' ? (node.dashes ?? []) : entriesOf(node);
}

/** Whether `node` is an indented literal with no type before it: its entries open the lines below. */
export function opensBlockBelow(node: SyntaxNode): node is IndentedLiteral {
  return (
    isIndented(node) &&
    (node.kind === 'ArrayLiteral' || node.kind === 'MapLiteral' || node.type === undefined)
  );
}

/** The fields of a fresh anonymous value in either §3.2 spelling, including in parentheses. */
export function freshStructItems(expression: Expression): StructLiteral['items'] | undefined {
  const node = unparenthesized(expression);
  return node.kind === 'StructLiteral' && node.type === undefined ? node.items : undefined;
}
