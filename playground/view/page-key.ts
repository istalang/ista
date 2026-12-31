/**
 * A key of the page's own, wherever on it the keyboard is: a debugger's (F8 to F11), and what
 * opens the files.
 *
 * Heard before anything else on the page (`capture`): the page's editor has uses of its own for
 * most of them, a browser for F11, and stepping is done with the code in sight and often the caret
 * in it. A key held down presses once: each step is asked of the session.
 *
 * `Mod` is the platform's own modifier, ⌘ on a Mac and Ctrl elsewhere: on a Mac, Ctrl+B is the
 * caret's, one letter back.
 */

import { useEffect, useRef } from 'react';

const isMac = (): boolean => globalThis.navigator.userAgent.includes('Mac');

/** The keys `event` pressed, as they are asked for; none where another modifier is held. */
function pressedKeys(event: KeyboardEvent): string | undefined {
  const { altKey, shiftKey, key } = event;
  const [mod, other] = isMac() ? [event.metaKey, event.ctrlKey] : [event.ctrlKey, event.metaKey];
  if (altKey || other) {
    return undefined;
  }
  const named = key.length === 1 ? key.toUpperCase() : key;
  return `${mod ? 'Mod+' : ''}${shiftKey ? 'Shift+' : ''}${named}`;
}

/** `keys` as the person's own keyboard has them. */
export const keyWords = (keys: string): string =>
  keys.replace('Mod+', isMac() ? '⌘' : 'Ctrl+').replace('Shift+', '⇧');

/** Does `act` as `keys` is pressed (`F10`, `Shift+F10`, `Mod+B`); with none to do the press comes to nothing. */
export function usePageKey(keys: string | undefined, act: (() => void) | undefined): void {
  const latest = useRef(act);
  latest.current = act;
  useEffect(() => {
    if (keys === undefined) {
      return;
    }
    const pressed = (event: KeyboardEvent) => {
      if (pressedKeys(event) !== keys) {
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
