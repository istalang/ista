/**
 * The places of the frame as a browser lays them out, at each width the layout is held to: a
 * plug-in's panel at every place has the size of its place, and nothing of the page covers it or
 * is covered. What each place does is places.test.tsx's, which has no layout.
 */

import type { Locator, Page } from 'playwright';
import { expect, it } from 'vitest';
import { longTestTimeout } from '../../../test/timeouts.ts';
import { openedPage } from '../../browser.test-kit.ts';

const timeout = longTestTimeout;

/** Each size of the page, and whether its side panel is a drawer over the main area. */
const pages = [
  { width: 1440, height: 900, isDrawer: false },
  { width: 1100, height: 900, isDrawer: false },
  { width: 800, height: 900, isDrawer: false },
  { width: 390, height: 844, isDrawer: true },
];
const [bar, side] = [48, 272];

const icon = (page: Page, title: string) =>
  page.getByRole('navigation', { name: 'Side panels' }).getByLabel(title, { exact: true });
const panel = (page: Page, title: string) =>
  page.getByRole('article', { name: title, exact: true });
const note = (page: Page) =>
  page.getByRole('status').filter({ has: page.getByRole('button', { name: 'Dismiss' }) });

async function opened(size: (typeof pages)[number], query = ''): Promise<Page> {
  const page = await openedPage(`frame/places/placed.html${query}`);
  await page.setViewportSize(size);
  await icon(page, 'Own side').waitFor();
  return page;
}

/** Opens the side panel `title`, unless it is open. */
async function showSide(page: Page, title: string): Promise<void> {
  if ((await icon(page, title).getAttribute('aria-pressed')) !== 'true') {
    await icon(page, title).click();
  }
  // Drawn, however small: a panel squeezed to nothing is what a test here says of it.
  await panel(page, title).waitFor({ state: 'attached' });
}

async function boxOf(part: Locator) {
  const box = await part.boundingBox();
  if (box === null) {
    throw new Error('The part measured is not drawn.');
  }
  return box;
}

/** Whether what is drawn at the left end of `part`, at its middle, is `part` itself. */
const isUncovered = (part: Locator) =>
  part.evaluate((element) => {
    const { left, top, height } = element.getBoundingClientRect();
    const drawn = document.elementFromPoint(left + 2, top + height / 2);
    return drawn !== null && element.contains(drawn);
  });

it.each(pages)(
  'draws a panel at each place in the box of its place, $width wide',
  {
    timeout,
  },
  async (size) => {
    const page = await opened(size);
    await page.getByRole('button', { name: 'Dismiss' }).click();
    const main = page.getByRole('region', { name: 'Main area' });
    expect((await boxOf(page.getByRole('navigation', { name: 'Side panels' }))).width).toBe(bar);

    await showSide(page, 'Own side');
    const own = await boxOf(page.getByRole('region', { name: 'Own side' }));
    expect(own.x).toBe(bar);
    expect((await boxOf(main)).x).toBe(size.isDrawer ? bar : bar + side);
    expect(own.width).toBe(size.isDrawer ? 300 : side);

    await showSide(page, 'Files');
    const files = await boxOf(panel(page, 'Files'));
    expect((await boxOf(panel(page, 'Under files'))).y).toBeGreaterThanOrEqual(
      files.y + files.height,
    );

    await page.getByRole('button', { name: 'Open a' }).click();
    const item = await boxOf(panel(page, 'Item'));
    const area = await boxOf(main);
    expect([item.x, item.width]).toEqual([area.x, area.width]);

    await page.getByRole('navigation', { name: 'Bottom panels' }).getByText('Below').click();
    const below = await boxOf(panel(page, 'Below'));
    expect([below.x, below.width]).toEqual([0, size.width]);
    expect(below.y).toBeGreaterThanOrEqual(area.y + area.height);
  },
);

it.each(pages)(
  'shows a note whole, no place drawn over its words, $width wide',
  {
    timeout,
  },
  async (size) => {
    const page = await opened(size);
    const words = note(page).getByText('Lost asked to stand under');
    await words.waitFor();
    expect(await isUncovered(words)).toBe(true);
  },
);

it.each([
  { width: 390, height: 844 },
  { width: 700, height: 900 },
  { width: 759, height: 900 },
])('keeps the layers of the main area under the drawer, $width wide', { timeout }, async (size) => {
  const page = await opened({ ...size, isDrawer: true });
  await showSide(page, 'Own side');
  // A layer as an editor lays its pinned lines: over what is beside it, by a z-index of its own.
  await page.getByRole('region', { name: 'Main area' }).evaluate((main) => {
    const layer = document.createElement('div');
    layer.style.cssText = 'position: absolute; inset: 0; z-index: 9; background: red';
    main.append(layer);
  });
  expect(await isUncovered(panel(page, 'Own side'))).toBe(true);
});

it.each(pages)(
  'keeps a side panel and its sections in reach, however long they are, $width wide',
  {
    timeout,
  },
  async (size) => {
    const page = await opened(size, '?crowded');
    await page.getByRole('button', { name: 'Dismiss' }).click();
    await showSide(page, 'Files');
    expect((await boxOf(panel(page, 'Files'))).height, 'the height of Files').toBeGreaterThan(0);
    for (const title of ['First long', 'Second long']) {
      const last = panel(page, title).getByText('row 60');
      // biome-ignore lint/performance/noAwaitInLoops: one page is scrolled at a time.
      await last.scrollIntoViewIfNeeded();
      expect(await isUncovered(last), `the last row of ${title}`).toBe(true);
    }
  },
);

it('brings a section unfolded under a long one into what is seen of the sections', {
  timeout,
}, async () => {
  const [size] = pages;
  const page = await opened(size as (typeof pages)[number], '?crowded');
  await page.getByRole('button', { name: 'Dismiss' }).click();
  const head = page.getByRole('button', { name: 'Second long' });
  await head.click();
  expect(await panel(page, 'Second long').count(), 'folded by its head').toBe(0);
  await head.click();
  const first = panel(page, 'Second long').getByText('row 1', { exact: true });
  await expect.poll(() => isUncovered(first)).toBe(true);
});

it.each(pages)(
  "keeps every control of the bottom panel's bar in sight, in a row below where one is short, with the clock's menu whole over it, $width wide",
  {
    timeout,
  },
  async (size) => {
    const page = await opened(size);
    await page.getByRole('button', { name: 'Dismiss' }).click();
    const tabs = page.getByRole('navigation', { name: 'Bottom panels' });
    await tabs.getByText('Timeline').click();
    const row = tabs.locator('xpath=..');
    // Nothing of the bar is scrolled to, in it or in the page: what does not fit is in a row below.
    expect(await row.evaluate(({ scrollWidth, clientWidth }) => scrollWidth - clientWidth)).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(size.width);
    const controls = await row.getByRole('button').all();
    for (const { x, width } of await Promise.all(controls.map(boxOf))) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x + width).toBeLessThanOrEqual(size.width);
    }
    const clock = page.getByRole('button', { name: 'Move the clock' });
    await clock.click();
    const menu = await boxOf(page.getByRole('dialog', { name: 'Move the clock' }));
    expect(menu.x).toBeGreaterThanOrEqual(0);
    expect(menu.x + menu.width).toBeLessThanOrEqual(size.width);
    expect(await isUncovered(page.getByRole('button', { name: '+1 week' }))).toBe(true);
  },
);
