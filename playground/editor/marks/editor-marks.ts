/**
 * The run's marks in the page's editor (docs/arch/playground.md, The record): those of the file
 * shown, drawn again as another is shown, as they change, and as a build names the files anew.
 */

import type { View } from '@istalang/ista/playground';
import type { CodeLooked } from '../../frame/code/code-looked.ts';
import type { CodeMarks, Marks } from '../../frame/code/line-marks.ts';
import type { MainOpen } from '../../frame/places/main/main-open.ts';
import { moduleShown } from '../../kit/words/sites.ts';
import type { ShownFile } from '../shown-file.ts';

/** What is drawn: whose marks, of which file, and whether of lines that may have moved. */
interface Drawn {
  readonly marks: CodeLooked['marks'];
  readonly module: string;
  readonly old: boolean;
}

/** Whether `one` and `other` are the same drawing: the marks are the same object while they are the same (code-looked.ts). */
const isSameDrawing = (one: Drawn | undefined, other: Drawn | undefined): boolean =>
  one?.marks === other?.marks && one?.module === other?.module && one?.old === other?.old;

/** Draws in `editor` the marks of the file `open` shows; `look` gives the code as it is looked at. */
export function editorMarks(
  view: View,
  open: MainOpen,
  editor: ShownFile,
): { readonly look: (code: CodeLooked) => void; readonly stop: () => void } {
  let looked: CodeLooked | undefined;
  let drawn: Drawn | undefined;
  const draw = () => {
    const module = moduleShown(open.get().shown, view.get());
    const now =
      looked === undefined || module === undefined
        ? undefined
        : { marks: looked.marks, module, old: looked.old };
    if (!isSameDrawing(now, drawn)) {
      drawn = now;
      editor.mark(now && { ...marksIn(now.marks, now.module), old: now.old });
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

/** The marks `code` has for the lines of `module`. */
export function marksIn({ byModule, rest, words }: CodeMarks, module: string): Marks {
  const { marked = new Map(), values = new Map() } = byModule.get(module) ?? {};
  return {
    marked,
    values,
    ...(rest === undefined ? {} : { rest }),
    ...(words?.module === module ? { words: { words: words.words, mark: words.mark } } : {}),
  };
}
