/**
 * A source file as a playground's page shows it, read-only: its text, with the spans an editor
 * colours (docs/arch/playground.md, Protocols, `source`).
 *
 * The spans are the language service's semantic tokens, the ones an editor's server gives
 * (editor/lsp/providers/semantic-tokens.ts), so a page with no editor in it colours a file as
 * the person's own editor does, from the tree the build checked: nothing is highlighted twice,
 * by a second grammar that would drift from the first.
 */

import { semanticTokensOf } from '../../editor/language-service/semantic-tokens/semantic-tokens.ts';
import type { Commands } from '../protocol/page-commands.ts';

/**
 * A source file asked of a shell: the page's command, with the build whose reading is meant, which
 * the session says. A line travels with the text it is of: an error's, a run's and the file's
 * shown are of one build, by how the texts stand (session/builds.ts).
 */
export type SourceAsked = Commands['source']['command'] & {
  /** The build in use, or the last attempt, whatever came of it. */
  readonly of: 'inUse' | 'attempt';
};

/**
 * The source `tree` is of, as a page shows it: a tree a build read stays that build's text. Typed
 * by what reads it: build/ imports the language service, never the compiler's syntax (dependency-layers.mjs).
 */
export function sourceShown(
  tree: Parameters<typeof semanticTokensOf>[0],
): Commands['source']['result'] {
  return {
    text: tree.source.text,
    spans: semanticTokensOf(tree).map(({ span, type }) => ({ ...span, token: type })),
  };
}
