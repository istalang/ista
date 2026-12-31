/**
 * A source file as a playground's page shows it, read-only: its text, with the spans an editor
 * colours (docs/arch/playground.md, Protocols, `source`).
 *
 * The spans are the language service's semantic tokens, the ones an editor's server gives
 * (editor/lsp/providers/semantic-tokens.ts), so a page with no editor in it colours a file as
 * the person's own editor does, from the tree the build checked: nothing is highlighted twice,
 * by a second grammar that would drift from the first.
 */

import type { SyntaxTree } from '../../compiler/syntax/tree/index.ts';
import { semanticTokensOf } from '../../editor/language-service/semantic-tokens/semantic-tokens.ts';
import type { Commands } from '../protocol/page-commands.ts';

/** The source `tree` is of, as a page shows it: a tree a build read stays that build's text. */
export function sourceShown(tree: SyntaxTree): Commands['source']['result'] {
  return {
    text: tree.source.text,
    spans: semanticTokensOf(tree).map(({ span, type }) => ({ ...span, token: type })),
  };
}
