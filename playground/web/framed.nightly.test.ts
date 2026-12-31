/**
 * The web shell in the page's own frame, in a real browser (docs/arch/playground-plugins.md):
 * what neither shows alone. The editor stands in the frame in the frame's colours, the
 * program runs from the header into the frame's panels, and the frame's narrowest layout with
 * an editor shows the code or the panels, one at a time.
 */

import type { Locator, Page } from 'playwright';
import { expect, it } from 'vitest';
import { longTestTimeout } from '../../test/timeouts.ts';
import { openedPage } from '../browser.test-kit.ts';

const timeout = longTestTimeout;

const wide = { width: 1280, height: 800 };
const small = { width: 600, height: 800 };

/** The test page opened at `size`, its editor up and its first build taken. */
async function opened(size = wide): Promise<Page> {
  const page = await openedPage('web/testing/framed.html');
  await page.setViewportSize(size);
  await page.locator('.monaco-editor').first().waitFor();
  await page.getByRole('button', { name: 'Run main' }).and(page.locator(':enabled')).waitFor();
  return page;
}

const backgroundOf = (part: Locator) =>
  part.evaluate((element) => getComputedStyle(element).backgroundColor);

/** The editor's own background, as Monaco's theme gives it. */
const editorBackground = (page: Page) =>
  backgroundOf(page.locator('.monaco-editor .monaco-editor-background').first());

/** The background the design gives code, read where the editor stands. */
const designBackground = (page: Page) =>
  page.getByRole('region', { name: 'Main area' }).evaluate((element) => {
    const probe = document.createElement('div');
    probe.style.backgroundColor = 'var(--color-code)';
    element.append(probe);
    const paint = new OffscreenCanvas(1, 1).getContext('2d');
    if (paint === null) {
      throw new Error('This browser paints no canvas.');
    }
    paint.fillStyle = getComputedStyle(probe).backgroundColor;
    paint.fillRect(0, 0, 1, 1);
    probe.remove();
    const [red, green, blue] = paint.getImageData(0, 0, 1, 1).data;
    return `rgb(${red}, ${green}, ${blue})`;
  });

it('runs the program from the header into the frame’s panels', { timeout }, async () => {
  const page = await opened();
  await page.getByRole('button', { name: 'Run main' }).click();
  await page.getByRole('navigation', { name: 'Bottom panels' }).getByText('Logs').click();
  const logged = page.getByText('welcoming');
  await logged.first().waitFor();
  expect(await logged.count()).toBeGreaterThan(0);
});

it('shows the editor in the frame’s colours, in either theme', { timeout }, async () => {
  const page = await opened();
  const dark = await editorBackground(page);
  expect(dark).toBe(await designBackground(page));
  await page.getByRole('button', { name: 'Light' }).click();
  await expect.poll(() => editorBackground(page)).not.toBe(dark);
  expect(await editorBackground(page)).toBe(await designBackground(page));
});

it('draws the side panel over the code where it is narrow, opened by an icon', {
  timeout,
}, async () => {
  const page = await opened(small);
  const code = page.getByRole('region', { name: 'Main area' });
  const side = page.getByRole('article', { name: 'Debugger' });
  expect([await code.isVisible(), await side.count()]).toEqual([true, 0]);
  const width = (await code.boundingBox())?.width;
  await page.getByRole('navigation', { name: 'Side panels' }).getByLabel('Debugger').click();
  await side.waitFor();
  // A drawer: the code keeps its width under it.
  expect((await code.boundingBox())?.width).toBe(width);
});
