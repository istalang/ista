/**
 * The page in a browser: it mounts, its stylesheet reaches it, and its widths lay it out,
 * none of which a component test sees (happy-dom does no layout and loads no stylesheet).
 */

import { expect, it } from 'vitest';
import { longTestTimeout } from '../test/timeouts.ts';
import { openedPage } from './browser.test-kit.ts';
import { type Division, divisionKey } from './frame/places/sized/sizes.ts';

const wide = { width: 1440, height: 900 };
const narrow = { width: 700, height: 800 };
const tiny = { width: 320, height: 640 };
/** A width of the side panel a person may have dragged it to, in pixels. */
const dragged = 340;

it('mounts styled in a browser', { timeout: longTestTimeout }, async () => {
  const page = await openedPage();
  const brand = page.getByRole('link', { name: 'Ista' });
  await brand.waitFor();
  // Tailwind's `font-semibold`: the browser's own weight for a link is 400.
  expect(await brand.evaluate((element) => getComputedStyle(element).fontWeight)).toBe('600');
});

it('has the regions of its layout at their sizes, the side panel a drawer where it is narrow', {
  timeout: longTestTimeout,
}, async () => {
  const page = await openedPage();
  await page.setViewportSize(wide);
  const icons = page.getByRole('navigation', { name: 'Side panels' });
  const side = page.getByRole('region', { name: 'Files' });
  const code = page.getByRole('region', { name: 'Main area' });
  const width = async (part: typeof icons) => Math.round((await part.boundingBox())?.width ?? 0);
  await side.waitFor();
  expect([await width(icons), await width(side)]).toEqual([48, 272]);
  expect(await width(code)).toBe(wide.width - 48 - 272);
  // This page reaches no session, so nothing in it is moved by hand: the width is the one the
  // browser kept of a person's drag.
  await page.evaluate(([key, kept]) => localStorage.setItem(key, kept), [
    divisionKey,
    JSON.stringify({ side: dragged } satisfies Division),
  ] as const);
  await page.reload();
  await expect.poll(() => width(side)).toBe(dragged);
  // Narrow, the side panel is shut, and opened it lies over the code, which keeps its width.
  await page.setViewportSize(narrow);
  await expect.poll(() => side.count()).toBe(0);
  expect(await width(code)).toBe(narrow.width - 48);
  await icons.getByLabel('Files').click();
  await side.waitFor();
  expect(await width(code)).toBe(narrow.width - 48);
  await page.setViewportSize(tiny);
  await page.getByText('at least 360 pixels wide').waitFor();
  expect(await icons.isVisible()).toBe(false);
});
