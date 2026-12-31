/**
 * The page `ista dev` serves (docs/arch/playground.md, Editing): the frame over the server's
 * session, its source the page's editor over the project's files as the disk holds them.
 *
 * A component of its own, since what is unsaved and what the disk's change asks are the shell's
 * state: the frame is drawn again as they change.
 */

import { type ReactNode, useSyncExternalStore } from 'react';
import { EditorPlace } from '../editor/editor-place.tsx';
import { Frame } from '../frame/frame.tsx';
import type { LoadPanel } from '../kit/panel.ts';
import type { LocalShell } from './local-shell.ts';

export function LocalPage({
  shell,
  loadPanel,
}: {
  /** The page's shell, made and disposed of by the page's entry. */
  readonly shell: LocalShell;
  readonly loadPanel: LoadPanel;
}): ReactNode {
  const question = useSyncExternalStore(shell.asked.subscribe, shell.asked.get);
  return (
    <Frame
      loadPanel={loadPanel}
      source={{
        editor: <EditorPlace shell={shell} />,
        files: shell.files,
        open: shell.open,
        look: shell.look,
        save: shell.save,
        unsaved: shell.unsaved,
        question,
      }}
      view={shell.view}
    />
  );
}
