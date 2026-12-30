/**
 * The page's code driven and read in a real browser as a person does it: its files, its tabs and
 * the edges between the parts of the page, each by what it is called on it.
 */

import type { Locator, Page } from 'playwright';

const files = (page: Page): Locator => page.getByRole('region', { name: 'Files' });

/** The row of the file or the folder `name` in the explorer. */
export const fileRow = (page: Page, name: string | RegExp): Locator =>
  files(page).getByRole('row', { name, exact: true });

/** The rows of the explorer in their order, each by its name and its errors where it has any. */
export const filesListed = (page: Page): Promise<readonly string[]> =>
  files(page)
    .getByRole('row')
    .evaluateAll((rows) => rows.map((row) => row.ariaLabel ?? ''));

const openTabs = (page: Page): Locator => page.getByRole('navigation', { name: 'Open files' });

/** The tabs over the code: a preview between `~`, the one shown between brackets. */
export const tabsOpen = (page: Page): Promise<readonly string[]> =>
  openTabs(page)
    .locator('[data-preview]')
    .evaluateAll((tabs) =>
      tabs.map((tab) => {
        const name = tab.textContent ?? '';
        const words = getComputedStyle(tab).fontStyle === 'italic' ? `~${name}~` : name;
        return tab.ariaPressed === 'true' ? `[${words}]` : words;
      }),
    );

/** The code region, which holds the file shown and what is said of it. */
export const codeRegion = (page: Page): Locator => page.getByRole('region', { name: 'Code' });

/** The edges of the page's parts, by what each resizes. */
export const edges = {
  explorer: 'Width of the files',
  panels: 'Width of the panels',
  timeline: 'Height of the timeline',
} as const;

const edge = (page: Page, name: string): Locator => page.getByRole('separator', { name });

/** Drags the edge `name` by `x` and `y` pixels. */
export async function edgeDragged(page: Page, name: string, x: number, y: number): Promise<void> {
  const box = await edge(page, name).boundingBox();
  if (box === null) {
    throw new Error(`The edge '${name}' is not drawn.`);
  }
  const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + x, from.y + y, { steps: 5 });
  await page.mouse.up();
}

/** Gives the part of the edge `name` back the size the page has for it. */
export const edgePressedTwice = (page: Page, name: string): Promise<void> =>
  edge(page, name).dblclick();

/** How large each part is, in whole pixels: the widths of the files and the panels, the tracks' height. */
export async function partSizes(page: Page): Promise<Readonly<Record<keyof typeof edges, number>>> {
  const [explorer, panels, timeline] = await page.evaluate(() =>
    ['explorer', 'panels', 'timeline'].map((part) => {
      const box = document.querySelector(`[data-part=${part}]`)?.getBoundingClientRect();
      return Math.round((part === 'timeline' ? box?.height : box?.width) ?? 0);
    }),
  );
  return { explorer: explorer ?? 0, panels: panels ?? 0, timeline: timeline ?? 0 };
}

/** The first line of the file shown that is in sight, by its number beside it; undefined while none is drawn. */
export const firstLineInSight = (page: Page): Promise<number | undefined> =>
  codeRegion(page).evaluate((region) => {
    const lines = [...region.querySelectorAll<HTMLElement>('[data-line], .line-numbers')];
    const box = (
      region.querySelector('.monaco-editor') ??
      region.querySelector('[data-line]')?.closest('.overflow-auto')
    )?.getBoundingClientRect();
    const inSight = lines
      .filter((line) => box !== undefined && line.getBoundingClientRect().top >= box.top - 1)
      .map((line) => Number(line.dataset.line ?? line.textContent));
    return inSight.length === 0 ? undefined : Math.min(...inSight);
  });

/** Scrolls the file shown down by `pixels`, the pointer over it. */
export async function codeScrolled(page: Page, pixels: number): Promise<void> {
  await codeRegion(page).hover();
  await page.mouse.wheel(0, pixels);
}
