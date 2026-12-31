/**
 * The editor as a frame is given it: its shell's own element (page-code.ts), which React
 * neither makes nor renders into, moved under a place that fills whatever the frame puts it in,
 * and shown in the frame's theme as it stands there.
 */

import type { View } from '@istalang/ista/playground';
import { useCallback, useEffect, useRef } from 'react';
import { useTheme } from '../frame/layout/layout.ts';
import { useSay } from '../frame/message/use-message.ts';
import { showEditorTheme } from './widget/editor-theme.ts';

/** What holds a page's editor, either shell. */
export interface EditorHeld {
  readonly view: View;
  /** The editor's element, placed by whoever renders the shell. */
  readonly editor: HTMLElement;
  /** Tells `heard` why a file shown could not be read, each time one is not; what stops it. */
  readonly onUnread: (heard: (why: string) => void) => () => void;
}

/** The editor's element, placed. */
export function EditorPlace({ shell }: { readonly shell: EditorHeld }) {
  const { editor } = shell;
  const [theme] = useTheme();
  // Under the header, where every refusal is said: the editor has no place of its own for words.
  const say = useSay(shell.view);
  const said = useRef(say);
  said.current = say;
  useEffect(() => shell.onUnread((why) => said.current(why)), [shell]);
  // A ref and no effect: the place is read for its colours once it is in the frame, which a ref
  // is called after, and again whenever the theme changes.
  const placed = useCallback(
    (place: HTMLElement | null) => {
      if (place === null) {
        return;
      }
      if (editor.parentElement !== place) {
        place.replaceChildren(editor);
      }
      showEditorTheme(place, theme);
    },
    [editor, theme],
  );
  return <div ref={placed} className="h-full min-h-0 w-full" />;
}
