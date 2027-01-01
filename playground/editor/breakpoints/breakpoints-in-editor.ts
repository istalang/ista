/**
 * The breakpoints in a page's editor (docs/arch/playground.md, Breakpoints): the dots in the
 * margin of the file it shows, and a press there.
 *
 * - **The session's lines are of the text of the build in use** and the file's text goes on ahead of it,
 *   so each is drawn where its line is now, by the lines the two texts share, and a press is told
 *   as the line it is in the build (../../view/pace/breakpoints.ts). Nothing is kept beside the
 *   two texts, so a dot can't drift from what the session holds.
 * - **A press builds nothing,** as nothing but the person's Build does: on text that went on from
 *   the build, the line is the nearest the build has.
 */

import type { View } from '@istalang/ista/playground';
import type { MainOpen } from '../../frame/places/main/main-open.ts';
import { moduleShown } from '../../kit/words/sites.ts';
import type { ProjectDocuments } from '../project-documents.ts';
import type { ShownFile } from '../shown-file.ts';
import { dotsIn, dotsOver, pressedAt } from './margin-dots.ts';
import {
  builtTexts,
  type LeftCode,
  projectBreakpoints,
  projectModule,
} from './project-breakpoints.ts';

interface Seams {
  readonly project: ProjectDocuments;
  /** The project as it was left before a reload; none where it opens anew. */
  readonly left: LeftCode | undefined;
  readonly open: MainOpen;
  readonly editor: ShownFile;
  /** What `kept` gives may be another now. */
  readonly moved: () => void;
}

/** Draws in the editor the breakpoints `view`'s session holds, and sets and takes them away there. */
export function breakpointsInEditor(view: View, { project, left, open, editor, moved }: Seams) {
  /** The module of the file shown: the project's own is known whatever is built. */
  const shown = (): string | undefined => {
    const file = open.get().shown;
    return file !== undefined && project.documentOf(file) !== undefined
      ? projectModule(file)
      : moduleShown(file, view.get());
  };
  const draw = () => {
    const { breakpoints, built } = read();
    const its = shown();
    const dots = dotsIn({ breakpoints }, its);
    editor.margin.draw(dotsOver(dots, its && built.get(its), editor.shown.text()));
  };
  const { read, reads, ...held } = projectBreakpoints(view, project, {
    left,
    shown,
    isRead: () => {
      draw();
      moved();
    },
  });
  const press = async (at: number) => {
    const its = shown();
    if (its === undefined) {
      return;
    }
    const pressed = editor.shown.text();
    const built = (await builtTexts(view, new Set([its]))).get(its);
    view.send(pressedAt(its, at, { shown: pressed, built }));
  };
  let last = view.get();
  const listening = [
    view.subscribe(() => {
      const now = view.get();
      const isMoved = now.breakpoints !== last.breakpoints || now.build !== last.build;
      last = now;
      if (isMoved) {
        reads();
      }
    }),
    editor.onShown(reads),
    editor.shown.onChange(draw),
    editor.margin.onPress(press),
  ];
  // Those the session holds already, with the file shown already: a page loaded again over a
  // session that went on (`ista dev`) hears of neither again, and would draw none.
  reads();
  return {
    ...held,
    stop: () => {
      for (const stop of listening) {
        stop();
      }
    },
  };
}
