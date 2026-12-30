/**
 * The run's marks in the page's editor (docs/arch/playground.md, The record): those of the file
 * shown, drawn again as another is shown, as they change, and as a build names the files anew.
 */

import type { View } from '@istalang/ista/playground';
import type { CodeLooked } from '../../frame/code/code-looked.ts';
import { marksIn } from '../../frame/code/line-marks.ts';
import type { OpenFiles } from '../../frame/code/open-files.ts';
import { filesNamed } from '../../kit/words/sites.ts';
import type { EditorMarks } from './ista-editor.ts';
import type { ShownFile } from './shown-file.ts';

/** A value of `marks` that is the same text while they are the same marks. */
const written = ({ marked, values, rest, old }: EditorMarks): string =>
  JSON.stringify([[...marked], [...values], rest, old]);

/** Draws in `editor` the marks of the file `open` shows; `look` gives the code as it is looked at. */
export function editorMarks(
  view: View,
  open: OpenFiles,
  editor: ShownFile,
): { readonly look: (code: CodeLooked) => void; readonly stop: () => void } {
  let looked: CodeLooked | undefined;
  let drawn: string | undefined;
  const draw = () => {
    const { shown } = open.get();
    const module = filesNamed(view.get()).find(({ path }) => path === shown)?.module;
    const marks =
      looked === undefined || module === undefined
        ? undefined
        : { ...marksIn(looked.marks, module), old: looked.old };
    const now = marks && written(marks);
    if (now !== drawn) {
      drawn = now;
      editor.mark(marks);
    }
  };
  const stops = [
    view.subscribe(draw),
    editor.onShown(() => {
      // Another document has none of the last one's decorations.
      drawn = undefined;
      draw();
    }),
  ];
  return {
    look: (code) => {
      looked = code;
      draw();
    },
    stop: () => {
      for (const stop of stops) {
        stop();
      }
    },
  };
}
