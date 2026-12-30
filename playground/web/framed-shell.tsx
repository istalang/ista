/**
 * A page's playground drawn: the frame it was given over the shell, its source the shell's
 * editor, its examples and what it asks (create-playground.tsx renders it).
 *
 * A component of its own, since the question of replacing edited code and the file the editor
 * shows are the shell's state: the frame is drawn again as either changes.
 */

import { type ReactNode, useSyncExternalStore } from 'react';
import type { EditedSource, FrameProps } from '../frame/frame.tsx';
import { EditorPlace } from './editor/editor-place.tsx';
import { ExamplePicker } from './examples/example-picker.tsx';
import { replaceQuestion } from './examples/replace-question.ts';
import { programFile } from './session/workspace-document.ts';
import type { WebShell } from './web-shell.ts';

/** What a frame is rendered with in a page: the frame's own, its source the page's editor. */
export type WebFrameProps = FrameProps & { readonly source: EditedSource };

/** A frame a page gives: the page's own (`Frame`, ../frame/frame.tsx) or a test's stub. */
export type WebFrame = (props: WebFrameProps) => ReactNode;

const BACK = 'Back to the program';
const folders = /^.*\//u;

export function FramedShell({
  shell,
  frame: Frame,
}: {
  readonly shell: WebShell;
  readonly frame: WebFrame;
}): ReactNode {
  const { asked } = useSyncExternalStore(shell.chosen.subscribe, shell.chosen.get);
  // Another file than the program: a source line of it gone to, shown read only.
  const read = useSyncExternalStore(shell.reading.subscribe, shell.reading.get);
  return (
    <Frame
      view={shell.view}
      loadPanel={shell.loadPanel}
      source={{
        editor: <EditorPlace shell={shell} />,
        file: (read ?? programFile).replace(folders, ''),
        module: shell.inEditor.module(),
        look: shell.inEditor.look,
        ...(read === undefined ? {} : { back: { title: BACK, press: shell.showProgram } }),
        examples: <ExamplePicker shell={shell} />,
        question: replaceQuestion(asked, shell.answer),
      }}
    />
  );
}
