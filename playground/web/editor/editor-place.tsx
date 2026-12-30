/**
 * The editor as a frame is given it: the shell's own element (../web-shell.ts), which React
 * neither makes nor renders into, moved under a place that fills whatever the frame puts it in,
 * and shown in the frame's theme as it stands there. Above it, while the editor shows another
 * file than the program (a source line of it gone to), what says so and leads back: nothing else
 * in the page tells a file that can't be edited from the program.
 */

import { useCallback, useSyncExternalStore } from 'react';
import { useTheme } from '../../frame/layout.ts';
import type { WebShell } from '../web-shell.ts';
import { showEditorTheme } from './editor-theme.ts';

const words = {
  reading: (file: string) => `${file}, read only`,
  back: 'Back to the program',
} as const;

const folders = /^.*\//u;

/** The editor's element, placed. */
export function EditorPlace({ shell }: { readonly shell: WebShell }) {
  const { editor, reading, showProgram } = shell;
  const [theme] = useTheme();
  const read = useSyncExternalStore(reading.subscribe, reading.get);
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
  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      {read === undefined ? null : (
        <div className="flex items-center justify-between gap-2 border-b px-3 py-1">
          <output>{words.reading(read.replace(folders, ''))}</output>
          <button type="button" className="rounded border px-2 py-1" onClick={showProgram}>
            {words.back}
          </button>
        </div>
      )}
      <div ref={placed} className="min-h-0 w-full flex-1" />
    </div>
  );
}
