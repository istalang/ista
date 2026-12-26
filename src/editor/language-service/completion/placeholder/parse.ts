/**
 * The module parsed with a placeholder name written at the cursor (index.ts says why): where the
 * placeholder goes, how it is cased, and the nodes of the parse holding it.
 *
 * A name already written at the cursor is the name the placeholder would join, so the tree as it
 * stands is that parse, and nothing is parsed again: the case a typed letter asks for. Only where
 * joining the placeholder would read otherwise is the text parsed with it (`standsAsWritten`): a
 * word the grammar may read as more than a name, which the placeholder makes a name whatever it
 * spells, a name whose casing it changes, and a value's name where type arguments may stand.
 */

import type { Token, TokenKind } from '../../../../compiler/syntax/tokens/index.ts';
import { isContextualWord } from '../../../../compiler/syntax/tokens/words/keywords.ts';
import type { SyntaxNode, SyntaxTree } from '../../../../compiler/syntax/tree/index.ts';
import { nodesAt } from '../../../../compiler/syntax/tree/traversal.ts';
import { casedAsType, isUnnamed } from '../../../../foundation/language/names/naming.ts';
import { createSourceText } from '../../../../foundation/text/source-text.ts';
import { codeTokensOf, parsedAfter } from '../../reading/tokens.ts';
import { type Cursor, writingStart } from '../cursor.ts';

/**
 * The module parsed with the placeholder at the cursor, which providers read for the construct
 * around it. Its nodes are not the checked tree's: one a checker query needs is found there by
 * position, which is the same before the cursor.
 */
export interface PlaceholderParse {
  readonly tree: SyntaxTree;
  /** The nodes holding the placeholder, from the root to the innermost. */
  readonly chain: readonly SyntaxNode[];
  /** Where the placeholder starts: the cursor's offset. */
  readonly offset: number;
}

/**
 * The node holding `node` on the way from the root to the placeholder; undefined for the root, and
 * for a node off that way. The chain is the parse's own record of who holds whom there, so no
 * place maps the parents of a whole tree it reads once.
 */
export function holderIn({ chain }: PlaceholderParse, node: SyntaxNode): SyntaxNode | undefined {
  const at = chain.lastIndexOf(node);
  return at > 0 ? chain[at - 1] : undefined;
}

/** A name no program writes by chance; its value is never read. */
const placeholder = 'completionPlaceholder';

/** The placeholder cased as a type's name (§4.1). */
const typePlaceholder = 'CompletionPlaceholder';

/**
 * The module as a name written at the cursor reads: the tree as it stands where a name stands
 * there as the placeholder joined to it would (`standsAsWritten`), else its text parsed with the
 * placeholder.
 */
export function placeholderParse(cursor: Cursor): PlaceholderParse {
  return standsAsWritten(cursor) ? asWritten(cursor) : parsedWithPlaceholder(cursor);
}

/**
 * The module's text with the placeholder at the cursor, joining what is written there, parsed
 * reusing what the edit left alike. After a type arguments' opener on the cursor's line
 * (`followsTypeArgumentsOpener`), the placeholder leads the name written there, cased as a type's
 * name, when that makes it a type argument after a name.
 */
export function parsedWithPlaceholder(cursor: Cursor): PlaceholderParse {
  if (followsTypeArgumentsOpener(cursor)) {
    const typed = parsedWith(cursor, typePlaceholder, writingStart(cursor));
    if (isTypeArgument(typed.chain)) {
      return typed;
    }
  }
  return parsedWith(cursor, placeholder, cursor.offset);
}

/**
 * Whether the name written at the cursor reads as the placeholder joined to it would, so the tree
 * as it stands is that parse:
 * - the grammar reads it as a name and nothing else: no keyword, no contextual word (§2.2), nor
 *   `_`, which stands for what is left unnamed;
 * - joined at the cursor it is cased as it is (§4.1), which the placeholder, cased as a value's,
 *   changes right after a type's leading `_` (`_‸Work`);
 * - where type arguments may stand, it is cased as a type's, as the placeholder leading it there
 *   is.
 */
function standsAsWritten(cursor: Cursor): boolean {
  const { tree, name, offset } = cursor;
  if (name?.kind !== 'identifier') {
    return false;
  }
  const { text } = tree.source;
  const spelling = text.slice(name.span.start, name.span.end);
  const joined = `${text.slice(name.span.start, offset)}${placeholder}`;
  return (
    !(isContextualWord(spelling) || isUnnamed(spelling)) &&
    casedAsType(joined) === casedAsType(spelling) &&
    (casedAsType(spelling) || !followsTypeArgumentsOpener(cursor))
  );
}

/** The tree as it stands, read at the name written at the cursor. */
export function asWritten(cursor: Cursor): PlaceholderParse {
  const { tree, offset } = cursor;
  return { tree, chain: nodesAt(tree, writingStart(cursor)), offset };
}

/**
 * Whether a `<` touching the name before it, as type arguments are written (`f<Int>`), stands
 * before the cursor on its line with no `>` closing it yet: only after one may the placeholder be
 * a type argument. A list closed before the cursor (a header's `-> Array<Int>:` above the
 * statement being written) opens nothing there.
 */
function followsTypeArgumentsOpener(cursor: Cursor): boolean {
  const tokens = codeTokensOf(cursor.tree);
  const written = writingStart(cursor);
  let closed = 0;
  for (let index = tokens.findLastIndex(({ span }) => span.end <= written); index > 0; index -= 1) {
    const token = tokens[index];
    const before = tokens[index - 1];
    if (token?.kind === '<' && before?.kind === 'identifier' && touches(before, token)) {
      if (closed === 0) {
        return true;
      }
      closed -= 1;
    }
    closed += (token && closers.get(token.kind)) ?? 0;
    if (token?.firstOnLine === true) {
      return false;
    }
  }
  return false;
}

/** How many type argument lists a token closes, as the parser splits a `>>` (cursor/tokens.ts). */
const closers: ReadonlyMap<TokenKind, number> = new Map([
  ['>', 1],
  ['>>', 2],
]);

/** Whether no space parts `before` from `after`, the token right after it. */
function touches(before: Token, after: Token): boolean {
  return before.span.end === after.span.start;
}

/** The module's text with `name` written at `at`, joining the name written at the cursor. */
function parsedWith({ tree, offset }: Cursor, name: string, at: number): PlaceholderParse {
  const { path, text } = tree.source;
  const source = createSourceText(path, text.slice(0, at) + name + text.slice(at));
  const parsed = parsedAfter(source, tree);
  return { tree: parsed, chain: nodesAt(parsed, offset), offset };
}

/** Whether the placeholder `chain` leads to stands among a name's type arguments. */
function isTypeArgument(chain: readonly SyntaxNode[]): boolean {
  return chain.some((node, index) => {
    const child = chain[index + 1];
    const isApplied = node.kind === 'TypeApplication' || node.kind === 'NamedType';
    return isApplied && child !== undefined && node.typeArguments.some((each) => each === child);
  });
}
