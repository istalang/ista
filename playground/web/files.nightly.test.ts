/**
 * The files of a page's project, edited in the web shell and the page's own frame, in a real
 * browser: two edited in tabs and built together, one made and imported, renamed and deleted, all
 * of it there after a reload; and the code's place, as either shell has it.
 */

import type { Page } from 'playwright';
import { expect, it } from 'vitest';
import { longTestTimeout } from '../../test/timeouts.ts';
import { openedPage } from '../browser.test-kit.ts';
import { codeRegion, fileRow, filesListed, tabsOpen } from '../frame/code/code-driven.test-kit.ts';
import { LINKED } from '../frame/code/linked-project.test-kit.ts';
import { codeInShellsTests } from '../frame/code-in-shells.test-kit.ts';
import {
  contextStands,
  debuggerShows,
  ready,
  runMain,
  selected,
  until,
} from '../frame/frame-driven.test-kit.ts';
import { pickExample } from './testing/example-picked.test-kit.ts';

const timeout = longTestTimeout;

const over = /^(?:Returned|Ended)$/u;
const wide = { width: 1500, height: 1000 };

/** The page on the example titled `title`, its build taken. */
async function opened(title: string): Promise<Page> {
  const page = await openedPage('web/testing/framed.html');
  await page.setViewportSize(wide);
  await page.locator('.monaco-editor').first().waitFor();
  await ready(page);
  await pickExample(page, title);
  await builds(page, 2);
  return page;
}

/** The page once build `number` is the one in use, of the code as it is. */
const builds = (page: Page, number: number): Promise<void> =>
  page.locator('header').getByText(`Build ${number}, up to date`).waitFor();

const anyBuild = /Build (?<number>\d+)/u;
const upToDate = /Build (?<number>\d+), up to date/u;

/** The number of the build in use as the header says it: of any, or while it is of the code as it stands. */
const buildSaid = async (page: Page, of: RegExp): Promise<number> => {
  const said = (await page.locator('header').textContent()) ?? '';
  return Number(of.exec(said)?.groups?.number ?? 0);
};

/** Longer than the page waits after an edit before it asks for a build, in milliseconds. */
const pastPause = 700;

/** The page once a later build than `before` is in use and no other follows it: every edit is in it. */
const builtSince = (page: Page, before: number): Promise<void> =>
  until(`a later build than ${before}, of the code as it stands`, async () => {
    const now = await buildSaid(page, upToDate);
    await page.waitForTimeout(pastPause);
    return now > before && (await buildSaid(page, upToDate)) === now
      ? { stands: undefined }
      : { stood: String(now) };
  });

/** Replaces the text of the file shown with `text`, and waits for the build of it to be taken. */
async function typed(page: Page, text: string): Promise<void> {
  // An edit before this one may still be waiting to be built.
  await page.waitForTimeout(pastPause);
  const before = await buildSaid(page, anyBuild);
  await page.locator('.monaco-editor').first().click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText(text);
  await builtSince(page, before);
}

/** Makes the file `path`, by the keyboard once the button is pressed. */
async function made(page: Page, path: string): Promise<void> {
  await page.getByRole('button', { name: 'New file', exact: true }).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('textbox', { name: 'Name of the new file' }).waitFor();
  await page.keyboard.type(path);
  await page.keyboard.press('Enter');
}

/** What `main` returned, once the page ran it again. */
async function mainReturned(page: Page): Promise<string | undefined> {
  await runMain(page).click();
  await contextStands(page, 'main, not saved, returned');
  await selected(page, 'main');
  await debuggerShows(page, over);
  const returned = page.getByRole('article', { name: 'Debugger' }).getByText('returned:');
  return (await returned.locator('..').textContent())?.replace('returned:', '').trim();
}

it('builds two files edited in their tabs together', { timeout }, async () => {
  const page = await opened('Priced');
  await fileRow(page, 'prices.ista').click();
  await expect.poll(() => tabsOpen(page)).toEqual(['main.ista', '[~prices.ista~]']);
  await typed(page, 'const price = 7\nconst postage = 3\n');
  // Edited, its tab is no preview any more.
  await expect.poll(() => tabsOpen(page)).toEqual(['main.ista', '[prices.ista]']);
  await fileRow(page, 'main.ista').click();
  await typed(
    page,
    "from './prices' import (price, postage)\n\nlive async fn main() -> Int: price * 10 + postage\n",
  );
  expect(await mainReturned(page)).toBe('73');
  // Each has its own undo, there still as its tab is shown again.
  await fileRow(page, 'prices.ista').click();
  await page.locator('.monaco-editor').first().click();
  const lines = codeRegion(page).locator('.view-lines');
  await expect
    .poll(async () => {
      await page.keyboard.press('ControlOrMeta+Z');
      return lines.textContent();
    })
    .toContain('40');
});

it('makes a file in a folder, imports it and runs it, and keeps it over a reload', {
  timeout,
}, async () => {
  const page = await opened('Priced');
  await made(page, 'Orders/Buy');
  await expect.poll(() => tabsOpen(page)).toEqual(['main.ista', '[Buy.ista]']);
  // Capitals are the file's name to the server too, whatever the editor's client makes of them.
  await typed(page, 'const bought = 5\n');
  await fileRow(page, 'main.ista').click();
  await typed(page, "from './Orders/Buy' import bought\n\nlive async fn main() -> Int: bought\n");
  expect(await mainReturned(page)).toBe('5');
  await page.reload();
  await ready(page);
  expect(await filesListed(page)).toEqual(['Orders', 'main.ista', 'prices.ista']);
  await fileRow(page, 'Orders').click();
  await fileRow(page, 'Buy.ista').click();
  await codeRegion(page).locator('.view-lines').getByText('bought').waitFor();
  expect(await mainReturned(page)).toBe('5');
});

it('renames a file and deletes one, the build and the tabs following', { timeout }, async () => {
  const page = await opened('Priced');
  await fileRow(page, 'prices.ista').click();
  await page.keyboard.press('F2');
  await page.getByRole('textbox', { name: 'New name' }).waitFor();
  await page.keyboard.type('costs');
  await page.keyboard.press('Enter');
  await expect.poll(() => tabsOpen(page)).toEqual(['main.ista', '[~costs.ista~]']);
  // What imported it does no more: its file is marked, and the error leads to the line.
  await fileRow(page, 'main.ista, 1 error').waitFor();
  const errors = page.getByRole('list', { name: 'Errors in your code' });
  await errors.getByRole('button').click();
  expect(await tabsOpen(page)).toEqual(['[main.ista]', '~costs.ista~']);
  await typed(page, "from './costs' import price\n\nlive async fn main() -> Int: price\n");
  expect(await mainReturned(page)).toBe('40');

  await page.getByRole('button', { name: 'What to do with costs.ista' }).click();
  await page.getByRole('menuitem', { name: 'Delete…' }).click();
  await page.getByText('Delete costs.ista? This can’t be undone.').waitFor();
  await page.getByRole('button', { name: 'Delete costs.ista' }).click();
  await expect.poll(() => filesListed(page)).toEqual(['main.ista, 1 error']);
  expect(await tabsOpen(page)).toEqual(['[main.ista]']);
});

it('lists the libraries of a project that is opened again with an error in it', {
  timeout,
}, async () => {
  const page = await opened('Linked');
  const library = page.getByRole('region', { name: 'Files' }).getByRole('button', { name: LINKED });
  await library.waitFor();
  await page.locator('.monaco-editor').first().click();
  await page.keyboard.press('ControlOrMeta+End');
  await page.keyboard.insertText('\nfn broken() -> Int: "no"\n');
  await fileRow(page, 'main.ista, 1 error').waitFor();
  await page.reload();
  await fileRow(page, 'main.ista, 1 error').waitFor();
  expect(await library.count()).toBe(1);
});

codeInShellsTests(() => opened('Linked'));
