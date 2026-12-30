/**
 * The key of one of the timeline's controls: a debugger's own, wherever on the page the keyboard
 * is.
 *
 * Heard before anything else on the page (`capture`): the page's editor has uses of its own for
 * F8 and F11, a browser for F11, and stepping is done with the code in sight and often the caret
 * in it. A key held down presses once: each step is asked of the session.
 */

import { useEffect, useRef } from 'react';

/** Does `act` as `keys` is pressed (`F10`, `Shift+F10`); with none to do the press comes to nothing. */
export function useControlKey(keys: string | undefined, act: (() => void) | undefined): void {
  const latest = useRef(act);
  latest.current = act;
  useEffect(() => {
    if (keys === undefined) {
      return;
    }
    const pressed = (event: KeyboardEvent) => {
      const name = `${event.shiftKey ? 'Shift+' : ''}${event.key}`;
      if (name !== keys || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) {
        latest.current?.();
      }
    };
    const { document } = globalThis;
    document.addEventListener('keydown', pressed, { capture: true });
    return () => document.removeEventListener('keydown', pressed, { capture: true });
  }, [keys]);
}
