/**
 * The run in a page's editor (docs/arch/playground-plugins.md, `openSource`): the editor is where
 * the page's code is, so a line gone to is shown in it, and the code follows what the page looks
 * at (../panels/shared/code-looked.ts) with the run's marks on its lines.
 *
 * - **A line of the program** is gone to as it stands in the editor, edited or not: the lines of
 *   a build older than the code may have moved, which whoever links one says (kit/words/sites.ts).
 * - **A line of another file of the example** (a module beside the program, a library's) opens
 *   that file in the editor, read only, its text asked of the session by the path the build names
 *   it (`source`), so what is shown is what was built.
 * - A site in no file of the build (the std's) is gone to nowhere: the editor stays as it is.
 * - **A link takes the caret, the position does not:** a line a person asked for is theirs to
 *   type at; a line the page follows as Forward is pressed leaves the focus on Forward.
 * - **The marks are of the file shown,** drawn again as another is, or as they change.
 */

import type { View } from '@istalang/ista/playground';
import { fileOf } from '../kit/words/sites.ts';
import type { CodeLooked } from '../panels/shared/code-looked.ts';
import { marksIn } from '../panels/shared/line-marks.ts';
import type { EditorMarks, IstaEditor } from './editor/ista-editor.ts';
import { programDocument, projectDocument, projectFile } from './session/workspace-document.ts';

type Line = NonNullable<ReturnType<View['get']>['source']>;

/** What shows the run in `editor`. */
export interface RunInEditor {
  /** Shows the code as the page looks at it: its marks, and the line it stands on. */
  readonly look: (code: CodeLooked) => void;
  readonly stop: () => void;
}

/** A value of `marks` that is the same text while they are the same marks. */
const written = ({ marked, values, rest, old }: EditorMarks): string =>
  JSON.stringify([[...marked], [...values], rest, old]);

/** The module of the document `editor` shows, as the build in use names its file. */
function moduleShown(view: View, editor: IstaEditor): string | undefined {
  const path = editor.reading() ?? projectFile(programDocument);
  const files = view.get().build?.taken?.files ?? [];
  return files.find((file) => projectFile(file.path) === path)?.module;
}

/** What draws on the file `editor` shows the marks `code` has for it, again only as they change. */
function marksDrawn(view: View, editor: IstaEditor) {
  let drawn: string | undefined;
  return {
    draw: (code: CodeLooked | undefined) => {
      const module = moduleShown(view, editor);
      const marks =
        code === undefined || module === undefined
          ? undefined
          : { ...marksIn(code.marks, module), old: code.old };
      const now = marks && written(marks);
      if (now !== drawn) {
        drawn = now;
        editor.mark(marks);
      }
    },
    // Another document has none of the last one's decorations.
    forget: () => {
      drawn = undefined;
    },
  };
}

/** Shows in `editor` each source line `view` is asked to go to, and the code as it is looked at. */
export function runInEditor(view: View, editor: IstaEditor): RunInEditor {
  let gone = view.get().source;
  let looked: CodeLooked | undefined;
  let stoodOn: string | undefined;
  /** The line asked for last, by a link or by the position: an older file read late is dropped. */
  let asked: Line | undefined;
  const marks = marksDrawn(view, editor);

  const goTo = (line: Line, focus: boolean) => {
    asked = line;
    // A site is of what runs: the build in use names its file.
    const file = fileOf(line.module, view.get().build?.taken);
    if (file === undefined) {
      return;
    }
    const at = { lineNumber: line.line, column: line.column };
    const document = projectDocument(file);
    if (document === programDocument) {
      editor.goTo(at, undefined, focus);
      return;
    }
    view.send({ kind: 'source', file }).then((answer) => {
      if (answer.kind === 'done' && asked === line) {
        editor.goTo(at, { document, text: answer.result.text }, focus);
      }
    });
  };

  const stopGoing = view.subscribe(() => {
    const { source } = view.get();
    if (source !== gone) {
      gone = source;
      if (source !== undefined) {
        goTo(source, true);
      }
    }
    // A build names the files anew, and what stands changes the marks.
    marks.draw(looked);
  });
  const stopReading = editor.onReading(() => {
    marks.forget();
    marks.draw(looked);
  });
  return {
    look: (code) => {
      looked = code;
      const on = code.at && `${code.at.module}:${code.at.line}`;
      if (on !== stoodOn) {
        stoodOn = on;
        if (code.at !== undefined) {
          goTo(code.at, false);
        }
      }
      marks.draw(code);
    },
    stop: () => {
      stopGoing();
      stopReading();
    },
  };
}
