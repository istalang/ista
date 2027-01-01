/**
 * How a key is said as the person's own keyboard has it, for whatever says one: a button's tooltip
 * here, and the page that hears it (view/page/page-key.ts).
 *
 * `Mod` is the platform's own modifier, ⌘ on a Mac and Ctrl elsewhere: on a Mac, Ctrl+B is the
 * caret's, one letter back.
 */

export const isMac = (): boolean => globalThis.navigator.userAgent.includes('Mac');

/** `keys` (`F10`, `Mod+B`) as the person's own keyboard has them. */
export const keyWords = (keys: string): string =>
  keys.replace('Mod+', isMac() ? '⌘' : 'Ctrl+').replace('Shift+', '⇧');
