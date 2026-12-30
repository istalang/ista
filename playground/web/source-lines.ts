/**
 * Going to a source line in a page that holds an editor (docs/work/playground/design.md §4.2,
 * `openSource`): the editor is where the page's code is, so a line gone to is shown in it.
 *
 * - **A line of the program** is gone to as it stands in the editor, edited or not: the lines of
 *   a build older than the code may have moved, which whoever links one says (kit/words/sites.ts).
 * - **A line of another file of the example** (a module beside the program, a library's) opens
 *   that file in the editor, read only, its text asked of the session by the path the build names
 *   it (`source`), so what is shown is what was built.
 * - A site in no file of the build (the std's) is gone to nowhere: the editor stays as it is.
 */

import type { View } from '@istalang/ista/playground';
import { fileOf } from '../kit/words/sites.ts';
import type { IstaEditor } from './editor/ista-editor.ts';
import { programDocument, projectDocument } from './session/workspace-document.ts';

/** Shows in `editor` each source line `view` is asked to go to; what stops it. */
export function sourceLinesShown(view: View, editor: IstaEditor): () => void {
  let last = view.get().source;
  return view.subscribe(() => {
    const { source, build } = view.get();
    if (source === last) {
      return;
    }
    last = source;
    // A site is of what runs: the build in use names its file.
    const file = source && fileOf(source.module, build?.taken);
    if (source === undefined || file === undefined) {
      return;
    }
    const at = { lineNumber: source.line, column: source.column };
    const document = projectDocument(file);
    if (document === programDocument) {
      editor.goTo(at);
      return;
    }
    view.send({ kind: 'source', file }).then((answer) => {
      // Another line asked for since is the one shown.
      if (answer.kind === 'done' && last === source) {
        editor.goTo(at, { document, text: answer.result.text });
      }
    });
  });
}
