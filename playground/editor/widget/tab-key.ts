/**
 * Whose the Tab key is in the page's editor: the page's until the person edits, then the code's.
 *
 * An editor that keeps Tab for indenting, as Monaco does, is where the keyboard's way through a
 * page ends: Tab from the header entered the code and indented it, and the panels were never
 * reached. So Tab passes through the editor as through any control, until the person types or
 * clicks in the code; from then it indents, and Escape, or leaving the editor, gives it back.
 * Rejected: Tab always the page's (Monaco's own Ctrl+M mode, left on), in a language whose blocks
 * are indented; and Tab always the code's with a hint, which leaves the first Tab a trap.
 */

import { type IDisposable, KeyCode, type editor as monacoEditor } from 'monaco-editor';

/** What the editor is named by, saying how the keyboard leaves it. */
export const CODE_LABEL = 'Code. Tab indents once you type; Escape, then Tab, leaves';

/** Gives Tab to the page until the code of `editor` is edited; what it returns ends that. */
export function tabPassesUntilEdited(editor: monacoEditor.ICodeEditor): IDisposable {
  const passes = (tabFocusMode: boolean) => editor.updateOptions({ tabFocusMode });
  passes(true);
  const listening = [
    editor.onMouseDown(() => passes(false)),
    // A text set whole is the page's doing, another example or file: no edit of the person's.
    editor.onDidChangeModelContent(({ isFlush }) => {
      if (!isFlush) {
        passes(false);
      }
    }),
    editor.onKeyDown(({ keyCode }) => {
      if (keyCode === KeyCode.Escape) {
        passes(true);
      }
    }),
    editor.onDidBlurEditorWidget(() => passes(true)),
  ];
  return {
    dispose: () => {
      for (const each of listening) {
        each.dispose();
      }
    },
  };
}
