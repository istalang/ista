/**
 * The page in a browser: it mounts, its stylesheet reaches it, and its widths lay it out,
 * none of which a component test sees (happy-dom does no layout and loads no stylesheet).
 */

import { expect, it } from 'vitest';
import { longTestTimeout } from '../test/timeouts.ts';
import { openedPage } from './browser.test-kit.ts';
import { type Division, divisionKey } from './frame/layout/sizes.ts';

const wide = { width: 1280, height: 800 };
const mid = { width: 1000, height: 800 };
/** A width of the panels' box that holds two: past 760 pixels. */
const madeWide = 780;
const tiny = { width: 320, height: 640 };

it('mounts styled in a browser', { timeout: longTestTimeout }, async () => {
  const page = await openedPage();
  const brand = page.getByRole('link', { name: 'Ista' });
  await brand.waitFor();
  // Tailwind's `font-semibold`: the browser's own weight for a link is 400.
  expect(await brand.evaluate((element) => getComputedStyle(element).fontWeight)).toBe('600');
});

it('lays its panels out by the width of their own box, as a person makes it', {
  timeout: longTestTimeout,
}, async () => {
  const page = await openedPage();
  const tabs = page.getByRole('navigation', { name: 'Panels' });
  const direction = () => tabs.evaluate((element) => getComputedStyle(element).flexDirection);
  await page.setViewportSize(wide);
  await tabs.waitFor();
  // As the page gives it, the panels' box is too narrow for two at this width: one, under tabs.
  expect(await direction()).toBe('row');
  // Made wide enough for two, they stand side by side, their list a column beside them.
  // This page reaches no session, so nothing in it is moved by hand: the width is the one the
  // browser kept of a person's drag.
  await page.evaluate(([key, kept]) => localStorage.setItem(key, kept), [
    divisionKey,
    JSON.stringify({ panels: madeWide } satisfies Division),
  ] as const);
  await page.reload();
  await expect.poll(direction).toBe('column');
  await page.setViewportSize(mid);
  await expect.poll(direction).toBe('row');
  await page.setViewportSize(tiny);
  await page.getByText('at least 360 pixels wide').waitFor();
  expect(await tabs.isVisible()).toBe(false);
});
