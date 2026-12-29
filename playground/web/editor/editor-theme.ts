/**
 * The editor's colours: the design's own (`page.css`), read where the editor stands, so the code
 * a person edits and the code the page shows read only are coloured alike
 * (../../kit/source/code-tones.ts), in whichever theme the frame is in.
 *
 * - **Monaco takes a theme as colours in hex,** and writes its own stylesheet from them, so it
 *   cannot be given the design's variables. They are read as the browser computes them at the
 *   editor's place and painted to a pixel, the one way a browser gives any colour (an `oklch`
 *   one) as red, green and blue.
 * - **One theme, defined again when the frame's changes:** Monaco's theme is the page's, not an
 *   editor's, and a page holds one editor.
 * - Where the design's stylesheet is not in the page, a colour reads empty and Monaco keeps its
 *   own for it.
 */

import { editor } from 'monaco-editor';
import { type CodeTone, codeTones } from '../../kit/source/code-tones.ts';

const themeName = 'ista';

/** The parts of the editor itself, each to the design's colour it takes. */
const chrome = {
  'editor.background': 'code',
  'editor.foreground': 'text',
  'editorLineNumber.foreground': 'mute',
  'editorLineNumber.activeForeground': 'ink',
  'editor.lineHighlightBackground': 'raise',
  'editorCursor.foreground': 'ink',
  'editorWidget.background': 'card',
  'editorWidget.border': 'line2',
} as const;

const HEX = 16;

/** `colour`, any CSS one, as `rrggbb`; undefined where the browser reads none in it. */
function hexOf(colour: string): string | undefined {
  if (colour === '') {
    return;
  }
  const paint = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
  if (paint === null) {
    return;
  }
  paint.fillStyle = colour;
  paint.fillRect(0, 0, 1, 1);
  const [red = 0, green = 0, blue = 0] = paint.getImageData(0, 0, 1, 1).data;
  return [red, green, blue].map((part) => part.toString(HEX).padStart(2, '0')).join('');
}

/** Shows every editor of the page in the design's colours as they stand at `place`. */
export function showEditorTheme(place: Element, theme: 'dark' | 'light'): void {
  const computed = getComputedStyle(place);
  const colourOf = (token: CodeTone | (typeof chrome)[keyof typeof chrome]) =>
    hexOf(computed.getPropertyValue(`--color-${token}`).trim());
  editor.defineTheme(themeName, {
    base: theme === 'dark' ? 'vs-dark' : 'vs',
    inherit: true,
    colors: Object.fromEntries(
      Object.entries(chrome).flatMap(([part, token]) => {
        const colour = colourOf(token);
        return colour === undefined ? [] : [[part, `#${colour}`]];
      }),
    ),
    rules: Object.entries(codeTones).flatMap(([token, tone]) => {
      const foreground = colourOf(tone);
      return foreground === undefined ? [] : [{ token, foreground }];
    }),
  });
  editor.setTheme(themeName);
}
