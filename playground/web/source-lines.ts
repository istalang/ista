/**
 * The run in a page's editor (docs/arch/playground-plugins.md, `openSource`): the editor is where
 * the page's code is, so a line gone to is shown in it, and the code follows what the page looks
 * at (../view/history/code-looked.ts) with the run's marks on its lines.
 *
 * - **A line of the program** is gone to as it stands in the editor, edited or not: the lines of
 *   a build older than the code may have moved, which whoever links one says (kit/words/sites.ts).
 * - **A line of another file of the example** (a module beside the program, a library's) opens
 *   that file in the editor, read only, its text asked of the session by the path the build names
 *   it (`source`), so what is shown is what was built.
 * - A site in no file of the build (the std's) is gone to nowhere: the editor stays as it is.
 * - **A link takes the caret, the position does not:** a line a person asked for is theirs to
 *   type at; a line the page follows as a step is pressed leaves the focus on that button.
 * - **Where the program stands nowhere, it is shown again** if the line stood on led to another
 *   file: a library's line is come to by walking, and left by it. A file a link opened stays.
 * - **The later wins,** a link or the line stood on moving; but a program that plays takes nobody
 *   from the code they type at.
 * - **The marks are of the file shown,** drawn again as another is, or as they change.
 */

import type { View } from '@istalang/ista/playground';
import { filesNamed } from '../kit/words/sites.ts';
import type { CodeLooked } from '../view/history/code-looked.ts';
import { marksIn } from '../view/history/line-marks.ts';
import type { EditorMarks, IstaEditor } from './editor/ista-editor.ts';
import {
  programDocument,
  programModule,
  projectDocument,
  projectFile,
} from './session/workspace-document.ts';

type Line = NonNullable<ReturnType<View['get']>['source']>;

/** What shows the run in `editor`. */
export interface RunInEditor {
  /** Shows the code as the page looks at it: its marks, and the line it stands on. */
  readonly look: (code: CodeLooked) => void;
  /** The module of the file the editor shows, as the build in use names it. */
  readonly module: () => string | undefined;
  readonly stop: () => void;
}

/** A value of `marks` that is the same text while they are the same marks. */
const written = ({ marked, values, rest, old }: EditorMarks): string =>
  JSON.stringify([[...marked], [...values], rest, old]);

/**
 * The module of the document `editor` shows: the program's own, known whatever is built, since a
 * page may open on code no build of works; another file's as the build in use names it.
 */
function moduleShown(view: View, editor: IstaEditor): string | undefined {
  const path = editor.reading();
  return path === undefined
    ? programModule
    : filesNamed(view.get()).find((file) => projectFile(file.path) === path)?.module;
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

/** What opens in `editor` the line of a file of the example, by whichever leads there. */
function linesOpened(view: View, editor: IstaEditor) {
  /** The line asked for last: an older one's file read late is dropped. */
  let asked: Line | undefined;
  /** Whether the file shown is another than the program because the position led to it. */
  let isLedAway = false;
  return {
    /** Goes to `line`, a link's (`focus`) or the position's. */
    goTo: (line: Line, focus: boolean) => {
      asked = line;
      // A site is of what runs: the build in use names its file, or an error of the code its own.
      const file = filesNamed(view.get()).find(({ module }) => module === line.module)?.path;
      if (file === undefined) {
        return;
      }
      const at = { lineNumber: line.line, column: line.column };
      const document = projectDocument(file);
      if (document === programDocument) {
        isLedAway = false;
        editor.goTo(at, undefined, focus);
        return;
      }
      view.send({ kind: 'source', file }).then((answer) => {
        if (answer.kind === 'done' && asked === line) {
          isLedAway = !focus;
          editor.goTo(at, { document, text: answer.result.text }, focus);
        }
      });
    },
    /** The position leads nowhere now: a file it led to gives way to the program. */
    back: () => {
      asked = undefined;
      if (isLedAway) {
        isLedAway = false;
        editor.showProgram();
      }
    },
  };
}

/** Shows in `editor` each source line `view` is asked to go to, and the code as it is looked at. */
export function runInEditor(view: View, editor: IstaEditor): RunInEditor {
  let gone = view.get().source;
  let looked: CodeLooked | undefined;
  let stoodOn: string | undefined;
  const lines = linesOpened(view, editor);
  const marks = marksDrawn(view, editor);

  const stopGoing = view.subscribe(() => {
    const { source } = view.get();
    if (source !== gone) {
      gone = source;
      if (source !== undefined) {
        lines.goTo(source, true);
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
        const { run, position } = view.get();
        const isPlaying = run?.life === 'live' && !run.paused && position === undefined;
        if (isPlaying && editor.isTypedIn()) {
          stoodOn = undefined;
        } else if (code.at === undefined) {
          lines.back();
        } else {
          lines.goTo(code.at, false);
        }
      }
      marks.draw(code);
    },
    module: () => moduleShown(view, editor),
    stop: () => {
      stopGoing();
      stopReading();
    },
  };
}
