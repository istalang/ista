/**
 * What the frame's own panels are drawn from beside their session (Files, Timeline): the page's
 * code and the files open over it, which only the frame holds. They are listed and drawn as any
 * panel is, so this reaches them as a context, never as a prop the drawing of a panel would have
 * to know one panel by.
 */

import { createContext, useContext } from 'react';
import type { PlacesHeld } from '../../view/pace/places-asked.ts';
import type { CodeLooked } from '../code/code-looked.ts';
import type { EditedCode } from '../code/code-pane.tsx';
import type { ExplorerEdits } from '../code/explorer/editing.ts';

export interface FrameOwn {
  readonly page: EditedCode;
  /** The code as the page looks at it. */
  readonly code: CodeLooked;
  /** What a person changes of which files the project has; none where that is not the page's. */
  readonly edits: ExplorerEdits | undefined;
  /** The places of what ran, asked once for the page. */
  readonly places: PlacesHeld;
  /** A file was opened from a list of them: a drawer gives way to it. */
  readonly onFileOpened: () => void;
}

export const FrameOwnGiven = createContext<FrameOwn | undefined>(undefined);

export function useFrameOwn(): FrameOwn {
  const own = useContext(FrameOwnGiven);
  if (own === undefined) {
    throw new Error("One of the frame's own panels is drawn outside a frame.");
  }
  return own;
}
