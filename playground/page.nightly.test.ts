/**
 * The page in a browser: it mounts, its stylesheet reaches it, and its three widths lay it out,
 * none of which a component test sees (happy-dom does no layout and loads no stylesheet).
 */

import { expect, it } from 'vitest';
import { longTestTimeout } from '../test/timeouts.ts';
import { openedPage } from './browser.test-kit.ts';

const wide = { width: 1280, height: 800 };
const mid = { width: 1000, height: 800 };
const tiny = { width: 320, height: 640 };

it('mounts styled in a browser', { timeout: longTestTimeout }, async () => {
  const page = await openedPage();
  const brand = page.getByRole('link', { name: 'Ista' });
  await brand.waitFor();
  // Tailwind's `font-semibold`: the browser's own weight for a link is 400.
  expect(await brand.evaluate((element) => getComputedStyle(element).fontWeight)).toBe('600');
});

it('lays its panels out by the width of its own box', { timeout: longTestTimeout }, async () => {
  const page = await openedPage();
  const tabs = page.getByRole('navigation', { name: 'Panels' });
  const direction = () => tabs.evaluate((element) => getComputedStyle(element).flexDirection);
  await page.setViewportSize(wide);
  await tabs.waitFor();
  expect(await direction()).toBe('column');
  await page.setViewportSize(mid);
  expect(await direction()).toBe('row');
  await page.setViewportSize(tiny);
  await page.getByText('at least 360 pixels wide').waitFor();
  expect(await tabs.isVisible()).toBe(false);
});
