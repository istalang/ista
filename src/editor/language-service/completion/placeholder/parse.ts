/**
 * The module parsed with a placeholder name written at the cursor (index.ts says why): where the
 * placeholder goes, how it is cased, and the nodes of the parse holding it.
 */

import { parse } from '../../../../compiler/parser/parse.ts';
import { scan } from '../../../../compiler/scanner/scan.ts';
import type { Token } from '../../../../compiler/syntax/tokens/index.ts';
import type { SyntaxNode, SyntaxTree } from '../../../../compiler/syntax/tree/index.ts';
import { nodesAt } from '../../../../compiler/syntax/tree/traversal.ts';
import { createSourceText } from '../../../../foundation/text/source-text.ts';
import { codeTokensOf } from '../../reading/tokens.ts';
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

/** A name no program writes by chance; its value is never read. */
const placeholder = 'completionPlaceholder';

/** The placeholder cased as a type's name (§4.1). */
const typePlaceholder = 'CompletionPlaceholder';

/**
 * The module's text with the placeholder at the cursor, parsed reusing what the edit left alike:
 * after a type arguments' opener on the cursor's line (`followsTypeArgumentsOpener`), cased as a
 * type's name before the name written there, when that makes it a type argument after a name;
 * else after that name, as a value's.
 */
export function placeholderParse(cursor: Cursor): PlaceholderParse {
  if (followsTypeArgumentsOpener(cursor)) {
    const typed = parsedWith(cursor, typePlaceholder, writingStart(cursor));
    if (isTypeArgument(typed.chain)) {
      return typed;
    }
  }
  return parsedWith(cursor, placeholder, cursor.offset);
}

/**
 * Whether a `<` touching the name before it, as type arguments are written (`f<Int>`), stands
 * before the cursor on its line: only after one may the placeholder be a type argument.
 */
function followsTypeArgumentsOpener(cursor: Cursor): boolean {
  const tokens = codeTokensOf(cursor.tree);
  const written = writingStart(cursor);
  for (let index = tokens.findLastIndex(({ span }) => span.end <= written); index > 0; index -= 1) {
    const token = tokens[index];
    const before = tokens[index - 1];
    if (token?.kind === '<' && before?.kind === 'identifier' && touches(before, token)) {
      return true;
    }
    if (token?.firstOnLine === true) {
      return false;
    }
  }
  return false;
}

/** Whether no space parts `before` from `after`, the token right after it. */
function touches(before: Token, after: Token): boolean {
  return before.span.end === after.span.start;
}

/** The module's text with `name` written at `at`, joining the name written at the cursor. */
function parsedWith({ tree, offset }: Cursor, name: string, at: number): PlaceholderParse {
  const { path, text } = tree.source;
  const source = createSourceText(path, text.slice(0, at) + name + text.slice(at));
  const scanned = scan(source);
  const parsed = parse(source, scanned, tree);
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
