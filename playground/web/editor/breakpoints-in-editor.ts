/**
 * The breakpoints in a page's editor (docs/arch/playground.md, Breakpoints): the dots in the
 * margin of the file it shows, and a press there.
 *
 * - **The session's lines are of the newest build's text** and the editor's text goes on ahead of
 *   it, so each is drawn where its line is now, by the lines the two texts share, and a press
 *   is told as the line it is in the build (view/pace/breakpoints.ts). Nothing is kept beside the two texts, so a dot
 *   can't drift from what the session holds.
 * - **A press builds first** what was typed since, so a line just written can be stopped at. While
 *   the code holds an error there is no such build: the line then is the nearest the last one had.
 * - The dots and the text they are of are read together (`built`): one alone, after a build,
 *   would be the lines of one text drawn over another.
 */

import { linesMoved, type View } from '@istalang/ista/playground';
import { dotsIn, dotsOver, lineBuilt, textGiven } from '../../view/pace/breakpoints.ts';
import type { KeptCode } from '../examples/kept-code.ts';
import { programModule } from '../session/workspace-document.ts';
import type { IstaEditor } from './ista-editor.ts';

interface Seams {
  /** The module of the file the editor shows, as the build in use names it. */
  readonly module: () => string | undefined;
  /** Has the text as it stands built, once it is; nothing where it already was. */
  readonly build: () => Promise<unknown>;
  /** The breakpoints changed. */
  readonly moved: () => void;
}

/** What was read of the file shown: its breakpoints, and the built text their lines are of. */
interface Read {
  readonly module: string;
  readonly text: string | undefined;
  readonly dots: ReturnType<typeof dotsIn>;
}

/** The text of the file `module` in `view`'s newest build; none where no build has it. */
async function builtText(view: View, module: string): Promise<string | undefined> {
  const answer = await view.send({ kind: 'built', module });
  return answer.kind === 'done' ? answer.result.text : undefined;
}

/** What is read of the file `editor` shows, again as often as `reads` is called; `isRead` once it is. */
function reading(view: View, editor: IstaEditor, module: Seams['module'], isRead: () => void) {
  const held: { shown: Read | undefined; program: Read | undefined } = {
    shown: undefined,
    program: undefined,
  };
  let asks = 0;
  return {
    held,
    reads: async () => {
      asks += 1;
      const mine = asks;
      const isProgram = editor.reading() === undefined;
      // The program's own is known whatever is built: a page may open on code no build of works.
      const its = isProgram ? programModule : module();
      const text = its === undefined ? undefined : await builtText(view, its);
      if (mine === asks) {
        held.shown =
          its === undefined ? undefined : { module: its, text, dots: dotsIn(view.get(), its) };
        held.program = isProgram ? held.shown : held.program;
        isRead();
      }
    },
  };
}

/** Draws in `editor` the breakpoints `view`'s session holds, and sets and takes them away there. */
export function breakpointsInEditor(
  view: View,
  editor: IstaEditor,
  { module, build, moved }: Seams,
) {
  const draw = () => {
    const { text, dots = new Map() } = held.shown ?? {};
    editor.margin.draw(dotsOver(dots, text, editor.shown.text()));
  };
  const { held, reads } = reading(view, editor, module, () => {
    draw();
    moved();
  });
  const press = async (at: number) => {
    const its = editor.reading() === undefined ? programModule : module();
    if (its !== undefined) {
      const pressed = editor.shown.text();
      await build();
      const text = await builtText(view, its);
      const line = lineBuilt(at, pressed, text);
      view.send({
        kind: 'breakpoint',
        module: its,
        line,
        change: 'toggle',
        ...textGiven(its, pressed, text),
      });
    }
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
    editor.onReading(reads),
    editor.shown.onChange(draw),
    editor.margin.onPress(press),
  ];
  return {
    /** The breakpoints for a page to keep, the program's by the lines of its text as it stands. */
    kept: (): NonNullable<KeptCode['breakpoints']> => {
      const { at, on } = view.get().breakpoints;
      const { text } = held.program ?? {};
      const went = linesMoved(text ?? editor.text(), editor.text());
      const line = (each: (typeof at)[number]) =>
        each.module === programModule ? went(each.line) : each.line;
      return { at: at.map((each) => ({ module: each.module, line: line(each), on: each.on })), on };
    },
    stop: () => {
      for (const stop of listening) {
        stop();
      }
    },
  };
}
