/**
 * The editor as a frame is given it: the shell's own element (../web-shell.ts), which React
 * neither makes nor renders into, moved under a place that fills whatever the frame puts it in,
 * and shown in the frame's theme as it stands there.
 */

import { useCallback, useEffect, useRef } from 'react';
import { useTheme } from '../../frame/layout/layout.ts';
import { useSay } from '../../frame/message/use-message.ts';
import type { WebShell } from '../web-shell.ts';
import { showEditorTheme } from './editor-theme.ts';

/** The editor's element, placed. */
export function EditorPlace({ shell }: { readonly shell: WebShell }) {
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
