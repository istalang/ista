/**
 * Where a frame puts the editor: the shell's own element (../web-shell.ts), which React neither
 * makes nor renders into, moved under the place a frame gives it.
 */

import { useCallback } from 'react';

/** The editor's element, placed. */
export function EditorPlace({
  editor,
  className,
  label,
}: {
  readonly editor: HTMLElement;
  readonly className?: string;
  /** How the place is named to whoever can't see it. */
  readonly label?: string;
}) {
  const placed = useCallback(
    (place: HTMLElement | null) => {
      if (place !== null && editor.parentElement !== place) {
        place.replaceChildren(editor);
      }
    },
    [editor],
  );
  return <section ref={placed} className={className} aria-label={label} />;
}
