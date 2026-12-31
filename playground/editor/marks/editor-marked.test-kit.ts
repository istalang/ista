/**
 * What the page's editor marks on its lines, read in a real browser: the run's marks, the values
 * written beside them, and the breakpoints in its margin. By the classes the editor draws them by, the one way Monaco says it.
 */

import type { Page } from 'playwright';

/**
 * The lines the editor marks, each as `line:mark`. Monaco draws a line's decoration in an overlay
 * of its own and the line's number in the margin, both at the line's top: they are matched by it.
 */
export function editorMarked(page: Page): Promise<readonly string[]> {
  return page
    .locator('.monaco-editor')
    .first()
    .evaluate((editor) => {
      const numbers = new Map(
        [...editor.querySelectorAll<HTMLElement>('.margin-view-overlays > div')].map((line) => [
          line.style.top,
          line.querySelector('.line-numbers')?.textContent ?? '',
        ]),
      );
      const marks = ['at', 'fail', 'replay', 'ran', 'link'];
      return [...editor.querySelectorAll<HTMLElement>('.view-overlays > div')].flatMap((line) => {
        const mark = marks.find((each) => line.querySelector(`.ista-line-${each}`) !== null);
        return mark === undefined ? [] : [`${numbers.get(line.style.top)}:${mark}`];
      });
    });
}

/** The lines the editor draws a breakpoint beside, one switched off too. */
export function editorBreakpoints(page: Page): Promise<readonly string[]> {
  return page
    .locator('.monaco-editor')
    .first()
    .evaluate((editor) => {
      const numbers = new Map(
        [...editor.querySelectorAll<HTMLElement>('.margin-view-overlays > div')].map((line) => [
          line.style.top,
          line.querySelector('.line-numbers')?.textContent ?? '',
        ]),
      );
      return [...editor.querySelectorAll<HTMLElement>('.glyph-margin-widgets .ista-dot')]
        .filter((dot) => !dot.classList.contains('ista-dot-offered'))
        .map((dot) => numbers.get(dot.style.top) ?? '?')
        .toSorted((one, other) => Number(one) - Number(other));
    });
}

/** Presses the number of the line `line` in the editor's margin, brought into sight. */
export async function editorMarginPressed(page: Page, line: number): Promise<void> {
  await page
    .locator('.monaco-editor .line-numbers')
    .filter({ hasText: new RegExp(`^${line}$`, 'u') })
    .first()
    .click();
}

/** The values the editor writes after its lines, their spaces as typed. */
export const editorValues = (page: Page): Promise<readonly string[]> =>
  page
    .locator('.monaco-editor .ista-line-value')
    .evaluateAll((all) => all.map((value) => (value.textContent ?? '').replaceAll('\u00a0', ' ')));
