/**
 * What must hold of the code's place in either shell, in a real browser, on a project that links a
 * library (code/linked-project.test-kit.ts): its files listed and opened in tabs, a library's line
 * gone to from the call stack, the parts of the page resized by hand and kept across a reload, and
 * the page at a phone's width.
 *
 * Each shell's test file registers these with how it opens its page (`codeInShellsTests`), as it
 * does both-shells.test-kit.ts's; code/code-driven.test-kit.ts drives and reads the page.
 */

import type { Page } from 'playwright';
import { expect, it } from 'vitest';
import { longTestTimeout } from '../../test/timeouts.ts';
import {
  codeRegion,
  codeScrolled,
  edgeDragged,
  edgePressedTwice,
  edges,
  fileRow,
  filesListed,
  firstLineInSight,
  partSizes,
  tabsOpen,
} from './code/code-driven.test-kit.ts';
import { LINKED } from './code/linked-project.test-kit.ts';
import {
  contextStands,
  control,
  lineHandle,
  panel,
  ready,
  runMain,
  selected,
  showPath,
} from './frame-driven.test-kit.ts';

const timeout = longTestTimeout;

const phone = { width: 390, height: 800 };
/** Scrolls past many lines of the prices, in pixels, and how long a scroll takes to stand, in milliseconds. */
const farDown = 900;
const settled = 300;
const pauseNext = 'At every await';
const play = /^Play/u;
const stepInto = /^Step into: /u;
/** The frames of the call stack: the library's function waiting, and the program's that called it. */
const workFrame = /^work.*jobs\.ista:4$/u;
const mainFrame = /^main\s*main\.ista:4$/u;

/** Registers the tests of the code's place, on pages opened by `linked`: the project, nothing run. */
/** Steps into until the tab `file` is open in front, a few presses at most: then it throws. */
async function steppedInto(page: Page, file: string): Promise<void> {
  const presses = 6;
  for (const _ of Array.from({ length: presses })) {
    // biome-ignore lint/performance/noAwaitInLoops: each step goes on from the one before.
    await control(page, stepInto).click();
    await page.waitForTimeout(settled);
    if ((await tabsOpen(page)).includes(file)) {
      return;
    }
  }
  throw new Error(
    `No step of ${presses} into opened ${file}: ${(await tabsOpen(page)).join(', ')}.`,
  );
}

export function codeInShellsTests(linked: () => Promise<Page>): void {
  it('lists the files, opens one pressed in the preview tab, and keeps it at a second press', {
    timeout,
  }, async () => {
    const page = await linked();
    expect(await filesListed(page)).toEqual([
      'main.ista',
      'package-lock.ista',
      'package.ista',
      'prices.ista',
    ]);
    expect(await tabsOpen(page)).toEqual(['[main.ista]']);
    await fileRow(page, 'package.ista').click();
    await expect.poll(() => tabsOpen(page)).toEqual(['main.ista', '[~package.ista~]']);
    await codeRegion(page).getByText('example.com/acme/shop').first().waitFor();
    // The next file looked at takes the preview; pressed twice it stays.
    await fileRow(page, 'prices.ista').dblclick();
    await expect.poll(() => tabsOpen(page)).toEqual(['main.ista', '[prices.ista]']);
    await page.getByRole('button', { name: 'Close main.ista' }).click();
    expect(await tabsOpen(page)).toEqual(['[prices.ista]']);
    // The files are closed and opened by the keyboard, wherever it is.
    await page.keyboard.press('ControlOrMeta+B');
    await expect.poll(() => page.getByRole('region', { name: 'Files' }).count()).toBe(0);
    await page.keyboard.press('ControlOrMeta+B');
    await fileRow(page, 'main.ista').waitFor();
  });

  it('shows each file where it was scrolled as its tab is shown again', { timeout }, async () => {
    const page = await linked();
    await fileRow(page, 'prices.ista').dblclick();
    await expect.poll(() => firstLineInSight(page)).toBe(1);
    await codeScrolled(page, farDown);
    await expect.poll(() => firstLineInSight(page)).toBeGreaterThan(1);
    // The scroll may be drawn over several frames: it is read once it stands.
    await page.waitForTimeout(settled);
    const left = await firstLineInSight(page);
    await fileRow(page, 'main.ista').click();
    await expect.poll(() => tabsOpen(page)).toEqual(['[main.ista]', 'prices.ista']);
    await codeRegion(page).getByText('await').first().waitFor();
    await fileRow(page, 'prices.ista').click();
    await expect.poll(() => firstLineInSight(page)).toBe(left);
  });

  it('steps into the std as into any path once it is asked to be shown, its file read only', {
    timeout,
  }, async () => {
    const page = await linked();
    await runMain(page).click();
    await contextStands(page, 'main, not saved, awaiting');
    await selected(page, 'main');
    const placesHeld = async () => Number(await lineHandle(page).getAttribute('aria-valuemax'));
    const own = await placesHeld();
    await showPath(page, '/lib');
    await showPath(page, '/std');
    // The std's lines are places once the session said them.
    await expect.poll(placesHeld).toBeGreaterThan(own);
    await lineHandle(page).focus();
    await page.keyboard.press('Home');
    // `main`, then the library's `work`, then the std's `time.delay` it calls: each some steps
    // in, a step being a call written and the std's own calls on the way being shown too.
    for (const file of ['[~jobs.ista~]', '[~time.ista~]']) {
      // biome-ignore lint/performance/noAwaitInLoops: each step goes on from the one before.
      await steppedInto(page, file);
    }
    const code = codeRegion(page);
    await code.getByText('library std').waitFor();
    await code.getByText('read only').waitFor();
    await code.getByText('fn delay').first().waitFor();
  });

  it('opens a library’s line from the call stack, read only, and lists the library’s files', {
    timeout,
  }, async () => {
    const page = await linked();
    const debugging = await panel(page, 'Debugger');
    await debugging.getByRole('button', { name: pauseNext }).click();
    await runMain(page).click();
    await contextStands(page, 'main, not saved, awaiting');
    await selected(page, 'main');
    await debugging.getByRole('button', { name: mainFrame }).click();
    await expect.poll(async () => (await tabsOpen(page))[0]).toBe('[main.ista]');
    await debugging.getByRole('button', { name: workFrame }).click();
    await expect.poll(() => tabsOpen(page)).toEqual(['main.ista', '[~jobs.ista~]']);
    const code = codeRegion(page);
    await code.getByText(LINKED).waitFor();
    await code.getByText('read only').waitFor();
    await code.getByText('delay').first().waitFor();
    await panel(page, 'Files');
    await page.getByRole('region', { name: 'Files' }).getByRole('button', { name: LINKED }).click();
    await page.getByRole('treegrid', { name: LINKED }).getByText('jobs.ista').waitFor();
  });

  it('is divided by hand, stays so over a reload, and goes back at a second press', {
    timeout,
  }, async () => {
    const page = await linked();
    const first = await partSizes(page);
    await edgeDragged(page, edges.side, 60, 0);
    await edgeDragged(page, edges.bottom, 0, -70);
    const set = await partSizes(page);
    expect(set).toEqual({ side: first.side + 60, bottom: first.bottom + 70 });
    await page.reload();
    await ready(page);
    expect(await partSizes(page)).toEqual(set);
    for (const name of Object.values(edges)) {
      // biome-ignore lint/performance/noAwaitInLoops: one edge is pressed after another.
      await edgePressedTwice(page, name);
    }
    expect(await partSizes(page)).toEqual(first);
  });

  it('fits a phone’s width, the files a drawer over the code', { timeout }, async () => {
    const page = await linked();
    // What was set on a wide page does not follow to a narrow one.
    await edgeDragged(page, edges.bottom, 0, -120);
    await page.setViewportSize(phone);
    await expect.poll(() => page.getByRole('region', { name: 'Files' }).count()).toBe(0);
    const width = () => page.evaluate(() => document.documentElement.scrollWidth);
    expect(await width()).toBeLessThanOrEqual(phone.width);
    await page.getByRole('navigation', { name: 'Side panels' }).getByLabel('Files').click();
    await fileRow(page, 'prices.ista').click();
    await expect.poll(() => tabsOpen(page)).toEqual(['main.ista', '[~prices.ista~]']);
    // The file chosen, the drawer gives way to it.
    expect(await page.getByRole('region', { name: 'Files' }).count()).toBe(0);
    await codeRegion(page).getByText('40').first().waitFor();
    await control(page, play).waitFor();
    expect(await width()).toBeLessThanOrEqual(phone.width);
  });
}
