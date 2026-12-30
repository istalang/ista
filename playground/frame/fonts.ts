/**
 * The page's two families (the canvas: Geist and Geist Mono), loaded by the frame that is drawn
 * in them, so a page of anyone's has them with nothing of its own.
 *
 * - **As faces added to the document, never `@font-face` in page.css:** `ista dev` compiles the
 *   stylesheet again from its source, over the panels' classes (build/page-outputs.ts), where a
 *   font's file has no address; a module's asset has one in every bundle, the built page's too.
 * - **The Latin files alone,** each with the range its own stylesheet gives it, so the second is
 *   fetched only where a text needs it. Any other script is drawn in the system's font, as
 *   page.css falls back.
 * - A face is fetched when something is first drawn in it: adding one costs nothing.
 */

import geistLatinExt from '@fontsource-variable/geist/files/geist-latin-ext-wght-normal.woff2?url';
import geistLatin from '@fontsource-variable/geist/files/geist-latin-wght-normal.woff2?url';
import monoLatinExt from '@fontsource-variable/geist-mono/files/geist-mono-latin-ext-wght-normal.woff2?url';
import monoLatin from '@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2?url';

/**
 * The ranges of the two Latin files, copied from the families' own stylesheets (`index.css` of
 * each package, at the version playground/package.json pins): a bump of either reads them again.
 */
const ranges = {
  latin:
    'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
  latinExt:
    'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF',
} as const;

/** Each file, by the family page.css names it by. */
const faces = [
  { family: 'Geist', file: geistLatin, range: ranges.latin },
  { family: 'Geist', file: geistLatinExt, range: ranges.latinExt },
  { family: 'Geist Mono', file: monoLatin, range: ranges.latin },
  { family: 'Geist Mono', file: monoLatinExt, range: ranges.latinExt },
] as const;

let isAdded = false;

/** Adds the page's families to the document, once however many frames it holds. */
export function addFonts(): void {
  if (isAdded || typeof FontFace === 'undefined') {
    return;
  }
  isAdded = true;
  for (const { family, file, range } of faces) {
    document.fonts.add(
      new FontFace(family, `url("${file}") format("woff2-variations")`, {
        weight: '100 900',
        display: 'swap',
        unicodeRange: range,
      }),
    );
  }
}
