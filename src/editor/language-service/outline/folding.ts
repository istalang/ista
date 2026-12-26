/**
 * Where a module folds: every bracket pair, every indented block and every list of items that
 * spans lines.
 *
 * Brackets are found from the code's tokens, a template's values' included, so every kind of
 * bracketed list folds alike: arguments,
 * parameters, collections, struct literals, braced blocks. Layout (§10.1) is found from the tree,
 * since only the parser knows where an indented block or an item list begins and ends:
 * - an indented block folds from the line that introduces it, where its `:` stands, past any
 *   docstring between, to its last line, and so does an indented value (§3.2), from its `=`,
 *   `return`, key or `-`;
 * - a declaration's members, and a `match`'s or a `select`'s cases, fold from the line naming the
 *   declaration or holding the keyword.
 *
 * A fold shows its first line and hides the rest, so one starting and ending on the same line
 * hides nothing and isn't listed. Two folds starting on one line keep the longer: an editor shows
 * one fold per line.
 */

import { isIndented } from '../../../compiler/syntax/expressions/indented-literals.ts';
import type { Token } from '../../../compiler/syntax/tokens/index.ts';
import type { SyntaxNode, SyntaxTree } from '../../../compiler/syntax/tree/index.ts';
import type { Identifier } from '../../../compiler/syntax/tree/node.ts';
import { spanIn } from '../../../compiler/syntax/tree/positions.ts';
import { extentIn, nodesUnder } from '../../../compiler/syntax/tree/traversal.ts';
import { lastIndexAtMost } from '../../../foundation/structures/collections/sorted.ts';
import { handlerOrElse, type SomeHandlers } from '../../../foundation/structures/kind-table.ts';
import { type LineMap, lineMapOf } from '../../../foundation/text/line-map.ts';
import type { Span } from '../../../foundation/text/span.ts';
import { closingBracketsOf, codeTokensOf } from '../reading/tokens.ts';

/** Lines `start` through `end`, 0-based. */
interface LineRange {
  readonly start: number;
  readonly end: number;
}

/** Every fold of `tree`, by its first line. */
export function foldingRangesOf(tree: SyntaxTree): readonly LineRange[] {
  const lines = lineMapOf(tree.source);
  const tokens = codeTokensOf(tree);
  const spans = [...bracketSpans(tree), ...layoutSpans(tree, tokens)];
  const longestByStart = new Map<number, LineRange>();
  for (const span of spans) {
    const range = lineRangeOf(lines, span);
    const known = longestByStart.get(range.start);
    if (range.end > range.start && (known === undefined || range.end > known.end)) {
      longestByStart.set(range.start, range);
    }
  }
  return [...longestByStart.values()].sort((first, second) => first.start - second.start);
}

function lineRangeOf(lines: LineMap, span: Span): LineRange {
  return {
    start: lines.positionAt(span.start).line,
    end: lines.positionAt(Math.max(span.start, span.end - 1)).line,
  };
}

/** From each opening bracket through the one closing it; an unclosed bracket folds nothing. */
function bracketSpans(tree: SyntaxTree): readonly Span[] {
  return [...closingBracketsOf(tree)].map(([opening, closing]) => ({
    start: opening.span.start,
    end: closing.span.end,
  }));
}

/** Indented blocks and item lists, which fold by layout rather than by brackets. */
function layoutSpans(tree: SyntaxTree, tokens: readonly Token[]): readonly Span[] {
  return nodesUnder(tree, tree.root).flatMap((node) => {
    // A literal written indented (§3.2) folds from the line that introduces it.
    const start = isIndented(node)
      ? introduced(tree, node, tokens)
      : handlerOrElse(layoutStarts, node, () => undefined)(tree, node, tokens);
    return start === undefined ? [] : [{ start, end: extentIn(tree, node).end }];
  });
}

const named = (tree: SyntaxTree, node: { readonly name: Identifier }) =>
  spanIn(tree, node.name.span).start;

const own = (tree: SyntaxTree, node: SyntaxNode) => spanIn(tree, node.span).start;

/** The token before `node`, which ends the line that introduces it: a `:`, `=`, `return` or `-`. */
const introduced = (tree: SyntaxTree, node: SyntaxNode, tokens: readonly Token[]) =>
  tokens[lastIndexAtMost(tokens, (token) => token.span.end, own(tree, node))]?.span.start;

/** Where each node that folds by layout starts its fold. */
// biome-ignore-start lint/style/useNamingConvention: the keys are the tree's node kinds.
const layoutStarts: SomeHandlers<SyntaxTree, SyntaxNode, [readonly Token[]], number | undefined> = {
  // An indented block starts where its first statement does, after its `:`; a braced one is a
  // bracket pair, and a short form's block, its call after its head, folds as that call (§6.5).
  Block: (tree, node, tokens) => {
    const before = tokens[lastIndexAtMost(tokens, (token) => token.span.end, own(tree, node))];
    return node.statements[0]?.span.from === node.span.from && before?.kind === ':'
      ? before.span.start
      : undefined;
  },
  StructDeclaration: named,
  SharedStructDeclaration: named,
  ExternStructDeclaration: named,
  ShapeDeclaration: named,
  EnumDeclaration: named,
  Variant: named,
  TraitDeclaration: named,
  Match: own,
  Select: own,
};
// biome-ignore-end lint/style/useNamingConvention: the keys are the tree's node kinds.
