/**
 * The editor as a frame is given it: the shell's own element (../web-shell.ts), which React
 * neither makes nor renders into, moved under a place that fills whatever the frame puts it in.
 */

import { useCallback } from 'react';

/** The editor's element, placed. */
export function EditorPlace({ editor }: { readonly editor: HTMLElement }) {
  const placed = useCallback(
    (place: HTMLElement | null) => {
      if (place !== null && editor.parentElement !== place) {
        place.replaceChildren(editor);
      }
    },
    [editor],
  );
  return <div ref={placed} className="h-full min-h-0 w-full" />;
}
