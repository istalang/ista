/**
 * A source file as a playground's page shows it, read-only: its text, with the spans an editor
 * colours (docs/work/playground/contracts.md §3, `source`).
 *
 * The spans are the language service's semantic tokens, the ones an editor's server gives
 * (editor/lsp/providers/semantic-tokens.ts), so a page with no editor in it colours a file as
 * the person's own editor does, from the tree the build checked: nothing is highlighted twice,
 * by a second grammar that would drift from the first.
 */

import type { ModuleId } from '../../compiler/program/module-ids.ts';
import { semanticTokensOf } from '../../editor/language-service/semantic-tokens/semantic-tokens.ts';
import type { Workspace } from '../../editor/language-service/workspace.ts';
import type { Commands } from '../protocol/page-commands.ts';

/** The source of `workspace`'s module `module`, as a page shows it; undefined where it holds none. */
export function sourceShown(
  workspace: Workspace,
  module: ModuleId,
): Commands['source']['result'] | undefined {
  const tree = workspace.treeOf(module);
  return (
    tree && {
      text: tree.source.text,
      spans: semanticTokensOf(tree).map(({ span, type }) => ({ ...span, token: type })),
    }
  );
}
