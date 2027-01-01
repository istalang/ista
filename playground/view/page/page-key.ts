/**
 * A key of the page's own, wherever on it the keyboard is: a debugger's (F8 to F11), and what
 * opens the files and the bottom panel.
 *
 * Heard before anything else on the page (`capture`): the page's editor has uses of its own for
 * most of them, a browser for F11, and stepping is done with the code in sight and often the caret
 * in it. A key held down presses once: each step is asked of the session. How a key is said is the kit's (kit/words/keys.ts).
 */

import { useEffect, useRef } from 'react';
import { isMac } from '../../kit/words/keys.ts';

/**
 * The keys `event` pressed, as they are asked for; none where another modifier is held. `Ctrl` is
 * the Control key itself, on a Mac too, where it is not `Mod`: elsewhere the two are one key, and
 * `asked` spells it `Mod`.
 */
function pressedKeys(event: KeyboardEvent): string | undefined {
  const { altKey, shiftKey, ctrlKey, metaKey, key } = event;
  if (altKey || (metaKey && !isMac())) {
    return undefined;
  }
  const mod = isMac() ? metaKey : ctrlKey;
  const ctrl = isMac() && ctrlKey;
  const named = key.length === 1 ? key.toUpperCase() : key;
  return `${mod ? 'Mod+' : ''}${ctrl ? 'Ctrl+' : ''}${shiftKey ? 'Shift+' : ''}${named}`;
}

/** `keys` as a press of them is spelled on this platform (`pressedKeys`). */
const asked = (keys: string): string => (isMac() ? keys : keys.replace('Ctrl+', 'Mod+'));

/** Does `act` as `keys` is pressed (`F10`, `Shift+F10`, `Mod+B`, ``Ctrl+` ``); with none to do the press comes to nothing. */
export function usePageKey(keys: string | undefined, act: (() => void) | undefined): void {
  const latest = useRef(act);
  latest.current = act;
  useEffect(() => {
    if (keys === undefined) {
      return;
    }
    const pressed = (event: KeyboardEvent) => {
      if (pressedKeys(event) !== asked(keys)) {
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
