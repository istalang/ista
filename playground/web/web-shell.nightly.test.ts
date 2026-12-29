/**
 * The web shell in a real browser (docs/work/playground/plan.md § P2c): Monaco on the language
 * server in a worker, the session beside it, the runner in a second worker, over a stub frame
 * that lists events and sends commands (testing/), with the playground's fixture plug-in.
 */

import type { Page } from 'playwright';
import { expect, it } from 'vitest';
import { longTestTimeout } from '../../test/timeouts.ts';
import { openedPage } from '../browser.test-kit.ts';

const timeout = longTestTimeout;

/** The build's line once the latest build is the one taken. */
const latestBuildTaken = /build (?<number>\d+) of \k<number>/u;

/** The test page opened, its first build made. */
async function opened(): Promise<Page> {
  const page = await openedPage('web/testing/index.html');
  await page.getByLabel('Build').getByText('build 1 of 1').waitFor();
  return page;
}

/** Replaces the program's text with `text`, typed as a person types it. */
async function typed(page: Page, text: string): Promise<void> {
  await page.locator('.monaco-editor').first().click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.press('Backspace');
  await page.keyboard.insertText(text);
}

it('shows a diagnostic and a completion as a program is edited', { timeout }, async () => {
  const page = await opened();
  await typed(page, 'from "/std/log" import * as log\nfn main() -> Int: "no"\n');
  // The editor's squiggle is the language server's; the build's list is the session's.
  await page.locator('.squiggly-error').first().waitFor();
  await page.getByLabel('Diagnostics').getByText('Expected Int, found String.').waitFor();
  await page.keyboard.press('ControlOrMeta+End');
  await page.keyboard.type('fn other(): log.');
  const suggested = page.locator('.suggest-widget').getByText('info', { exact: true });
  await suggested.waitFor();
  expect(await suggested.count()).toBe(1);
});

it('runs the program and shows its events, its panels the fixture’s', { timeout }, async () => {
  const page = await opened();
  await page.getByRole('button', { name: 'Start main' }).click();
  await page.getByLabel('Logs').getByText('welcoming').waitFor();
  await page.getByLabel('Starts').getByText('main finished 2').waitFor();
  await page.getByLabel('Outbox').getByText('ada@example.com: Welcome').waitFor();
  // The fixture's reminder outlives `main`: the run ends by itself once it is over too.
  const ended = page.getByLabel('Run').getByText('ended finished');
  await ended.waitFor();
  expect(await ended.count()).toBe(1);
});

it('runs the program as it was edited', { timeout }, async () => {
  const page = await opened();
  await typed(page, 'live async fn main() -> Int: 41\n');
  await page.getByLabel('Build').getByText('build 2 of 2').waitFor();
  await page.getByRole('button', { name: 'Start main' }).click();
  const finished = page.getByLabel('Starts').getByText('main finished 41');
  await finished.waitFor();
  expect(await finished.count()).toBe(1);
});

it('stops an endless loop while the page stays alive', { timeout }, async () => {
  const page = await opened();
  await page.getByLabel('Example').selectOption('loop');
  await page.getByLabel('Build').getByText('build 2 of 2').waitFor();
  await page.getByRole('button', { name: 'Start main' }).click();
  await page.getByLabel('Run').getByText('live busy').waitFor();
  // The page answers while the runner's worker spins: the click is taken and the run ends.
  await page.getByRole('button', { name: 'Stop' }).click();
  await page.getByLabel('Run').getByText('ended stopped').waitFor();
  expect(await page.evaluate(() => 1 + 1)).toBe(2);
});

it('replaces one example’s host modules with another’s', { timeout }, async () => {
  const page = await opened();
  await page.getByLabel('Stand-ins').getByText('mail').first().waitFor();
  await page.getByLabel('Example').selectOption('notes');
  await page.getByLabel('Stand-ins').getByText('notes').first().waitFor();
  expect(await page.getByLabel('Outbox').count()).toBe(0);
  await page.getByRole('button', { name: 'Start main' }).click();
  await page.getByLabel('Notes').getByText('noted: second').waitFor();
  await page.getByLabel('Starts').getByText('main finished 2').waitFor();
});

it('starts clean on another example’s host modules while a run lives', { timeout }, async () => {
  const page = await opened();
  await page.getByLabel('Example').selectOption('loop');
  await page.getByLabel('Build').getByText('build 2 of 2').waitFor();
  await page.getByRole('button', { name: 'Start main' }).click();
  await page.getByLabel('Run').getByText('live busy').waitFor();
  // The loop still spins as the other example is picked: its runner is ended with its run.
  await page.getByLabel('Example').selectOption('notes');
  await page.getByLabel('Build').getByText('build 3 of 3').waitFor();
  await page.getByLabel('Stand-ins').getByText('notes').first().waitFor();
  expect(await page.getByLabel('Run').textContent()).toBe('none');
  expect(await page.getByLabel('Starts').getByRole('listitem').count()).toBe(0);
  await page.getByRole('button', { name: 'Start main' }).click();
  await page.getByLabel('Starts').getByText('main finished 2').waitFor();
});

it('opens the example picked last, asking nothing where no code was edited', {
  timeout,
}, async () => {
  const page = await opened();
  await page.getByLabel('Stand-ins').getByText('mail').first().waitFor();
  await page.evaluate(() => {
    const asked: string[] = [];
    Object.assign(globalThis, { asked });
    new MutationObserver(() => {
      const question = document.querySelector('[role=alertdialog]')?.textContent;
      if (question !== undefined && question !== null) {
        asked.push(question);
      }
    }).observe(document.body, { subtree: true, childList: true });
  });
  // One pick straight after another, as arrow keys on the list make them: the second lands
  // while the first example is still opening.
  await page.getByLabel('Example').selectOption('notes');
  await page.getByLabel('Example').selectOption('loop');
  await page.getByLabel('Build').getByText(latestBuildTaken).waitFor();
  await expect.poll(() => page.getByLabel('Example').inputValue()).toBe('loop');
  expect(await page.locator('.view-lines').first().textContent()).toContain('rounds');
  expect(await page.evaluate(() => (globalThis as unknown as { asked: string[] }).asked)).toEqual(
    [],
  );
});

it('keeps what was typed just before a reload', { timeout }, async () => {
  const page = await opened();
  await typed(page, 'live async fn main() -> Int: 77\n');
  await page.reload();
  await page.getByLabel('Build').getByText('build 1 of 1').waitFor();
  expect(await page.locator('.view-lines').first().textContent()).toContain('77');
});

it('asks before edited code is replaced, and keeps the code across a reload', {
  timeout,
}, async () => {
  const page = await opened();
  const edited = 'fn main() -> Int: 41\n';
  await typed(page, edited);
  await page.getByLabel('Build').getByText('build 2 of 2').waitFor();
  await page.getByLabel('Example').selectOption('notes');
  await page.getByRole('alertdialog').getByText('replaces the code you edited').waitFor();
  await page.getByRole('button', { name: 'Keep editing' }).click();
  expect(await page.getByRole('alertdialog').count()).toBe(0);
  expect(await page.locator('.view-lines').first().textContent()).toContain('41');
  await page.reload();
  await page.getByLabel('Build').getByText('build 1 of 1').waitFor();
  expect(await page.locator('.view-lines').first().textContent()).toContain('41');
  await page.getByLabel('Example').selectOption('notes');
  await page.getByRole('button', { name: 'Replace my code' }).click();
  await page.getByLabel('Stand-ins').getByText('notes').first().waitFor();
  expect(await page.locator('.view-lines').first().textContent()).toContain('note');
  // A reload opens the example that was open, on its own host modules.
  await page.reload();
  await page.getByLabel('Build').getByText('build 1 of 1').waitFor();
  expect(await page.getByLabel('Example').inputValue()).toBe('notes');
  await page.getByLabel('Stand-ins').getByText('notes').first().waitFor();
});
