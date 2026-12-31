/**
 * A page's playground drawn: the frame it was given over the shell, its source the shell's
 * editor, its examples and what it asks (create-playground.tsx renders it).
 *
 * A component of its own, since the question of replacing edited code is the shell's state: the
 * frame is drawn again as it changes.
 */

import { type ReactNode, useSyncExternalStore } from 'react';
import { EditorPlace } from '../editor/editor-place.tsx';
import type { EditedSource, FrameProps } from '../frame/frame.tsx';
import { ExamplePicker } from './examples/example-picker.tsx';
import { replaceQuestion } from './examples/replace-question.ts';
import type { WebShell } from './web-shell.ts';

/** What a frame is rendered with in a page: the frame's own, its source the page's editor. */
export type WebFrameProps = FrameProps & { readonly source: EditedSource };

/** A frame a page gives: the page's own (`Frame`, ../frame/frame.tsx) or a test's stub. */
export type WebFrame = (props: WebFrameProps) => ReactNode;

export function FramedShell({
  shell,
  frame: Frame,
}: {
  readonly shell: WebShell;
  readonly frame: WebFrame;
}): ReactNode {
  const { asked } = useSyncExternalStore(shell.chosen.subscribe, shell.chosen.get);
  return (
    <Frame
      view={shell.view}
      loadPanel={shell.loadPanel}
      source={{
        editor: <EditorPlace shell={shell} />,
        files: shell.files,
        changes: shell.files,
        open: shell.open,
        look: shell.look,
        save: shell.save,
        examples: <ExamplePicker shell={shell} />,
        question: replaceQuestion(asked, shell.answer),
      }}
    />
  );
}
