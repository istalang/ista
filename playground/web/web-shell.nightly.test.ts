/**
 * The web shell in a real browser: Monaco on the language
 * server in a worker, the session beside it, the runner in a second worker, over a stub frame
 * that lists events and sends commands (testing/), with the playground's fixture plug-in.
 */

import type { Page } from 'playwright';
import { expect, it } from 'vitest';
import { longTestTimeout } from '../../test/timeouts.ts';
import { openedPage } from '../browser.test-kit.ts';
import { examplePicker, pickExample } from './testing/example-picked.test-kit.ts';

const timeout = longTestTimeout;

/** The build's line once the latest build is the one taken. */
const latestBuildTaken = /build (?<number>\d+) of \k<number>/u;

/** A diagnostic of what was typed at the start of the second line. */
const typedOnLineTwo = /^2:1 /u;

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

/** Asks for a build of the code as the page holds it: nothing builds by itself. */
const build = (page: Page): Promise<void> =>
  page.getByRole('button', { name: 'Build', exact: true }).click();

/** The answer that opens the example asked for over edited code. */
const opensAsked = /^Open /u;

it('shows a diagnostic and a completion as a program is edited', { timeout }, async () => {
  const page = await opened();
  await typed(page, 'from "/std/log" import * as log\nfn main() -> Int: "no"\n');
  // The editor's squiggle is the language server's, live; the build's list is the session's,
  // of the build asked for.
  await page.locator('.squiggly-error').first().waitFor();
  expect(await page.getByLabel('Diagnostics').getByRole('listitem').count()).toBe(0);
  await build(page);
  await page.getByLabel('Diagnostics').getByText('Expected Int, found String.').waitFor();
  await page.keyboard.press('ControlOrMeta+End');
  await page.keyboard.type('fn other(): log.');
  const suggested = page.locator('.suggest-widget').getByText('info', { exact: true });
  await suggested.waitFor();
  expect(await suggested.count()).toBe(1);
});

/** The lines of the program as the editor draws them, from the top, their spaces as typed. */
const linesDrawn = (page: Page): Promise<readonly string[]> =>
  page.locator('.monaco-editor .view-line').evaluateAll((lines) =>
    lines
      .map((line) => ({
        top: Number.parseFloat((line as HTMLElement).style.top),
        text: (line.textContent ?? '').replaceAll('\u00a0', ' '),
      }))
      .sort((one, other) => one.top - other.top)
      .map(({ text }) => text),
  );

it('indents after a colon and comments a line, as the language’s configuration says', {
  timeout,
}, async () => {
  const page = await opened();
  await typed(page, '');
  await page.keyboard.type('fn main() -> Int:');
  await page.keyboard.press('Enter');
  await page.keyboard.type('1');
  await expect.poll(() => linesDrawn(page)).toEqual(['fn main() -> Int:', '  1']);
  await page.keyboard.press('ControlOrMeta+/');
  await expect.poll(() => linesDrawn(page)).toEqual(['fn main() -> Int:', '  # 1']);
});

it('runs the program and shows its events, its panels the fixture’s', { timeout }, async () => {
  const page = await opened();
  await page.getByRole('button', { name: 'Start main' }).click();
  await page.getByLabel('Logs').getByText('welcoming').waitFor();
  await page.getByLabel('Starts').getByText('main returned 2').waitFor();
  await page.getByLabel('Outbox').getByText('ada@example.com: Welcome').waitFor();
  // The fixture's reminder outlives `main`: the run ends by itself once it is over too.
  const ended = page.getByLabel('Run').getByText('ended finished');
  await ended.waitFor();
  expect(await ended.count()).toBe(1);
});

it('runs the program as it was edited', { timeout }, async () => {
  const page = await opened();
  await typed(page, 'live async fn main() -> Int: 41\n');
  // An edit builds nothing: the build in use is still the first.
  await page.getByLabel('Build').getByText('build 1 of 1, ahead').waitFor();
  await build(page);
  await page.getByLabel('Build').getByText('build 2 of 2').waitFor();
  await page.getByRole('button', { name: 'Start main' }).click();
  const finished = page.getByLabel('Starts').getByText('main returned 41');
  await finished.waitFor();
  expect(await finished.count()).toBe(1);
});

it('stops an endless loop while the page stays alive', { timeout }, async () => {
  const page = await opened();
  await pickExample(page, 'Loop');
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
  await pickExample(page, 'Notes');
  await page.getByLabel('Stand-ins').getByText('notes').first().waitFor();
  expect(await page.getByLabel('Outbox').count()).toBe(0);
  await page.getByRole('button', { name: 'Start main' }).click();
  await page.getByLabel('Notes').getByText('noted: second').waitFor();
  await page.getByLabel('Starts').getByText('main returned 2').waitFor();
});

it('goes to a source line in the editor: another module’s, edited there, and the program’s again', {
  timeout,
}, async () => {
  const page = await opened();
  await pickExample(page, 'Priced');
  await page.getByLabel('Build').getByText(latestBuildTaken).waitFor();
  const code = page.locator('.view-lines');
  await page.getByRole('button', { name: 'Go to prices.ista:2' }).click();
  const shown = page.getByLabel('Shown');
  await shown.getByText('prices.ista').waitFor();
  await code.getByText('postage').waitFor();
  // It is the project's own, edited where it is gone to: the caret is at the line.
  await page.keyboard.type('here');
  await build(page);
  await page.getByLabel('Diagnostics').getByText(typedOnLineTwo).first().waitFor();
  await page.getByRole('button', { name: 'Go to main.ista:2' }).click();
  await code.getByText('import').waitFor();
  expect(await shown.textContent()).toBe('main.ista');
  // Another example's files lie where these did: these are let go of with them.
  await pickExample(page, 'Mail');
  await page.getByRole('button', { name: opensAsked }).click();
  await page.getByLabel('Stand-ins').getByText('mail').first().waitFor();
  await page.getByLabel('Build').getByText(latestBuildTaken).waitFor();
  expect(await page.getByLabel('Diagnostics').getByRole('listitem').count()).toBe(0);
});

it('starts clean on another example’s host modules while a run lives', { timeout }, async () => {
  const page = await opened();
  await pickExample(page, 'Loop');
  await page.getByLabel('Build').getByText('build 2 of 2').waitFor();
  await page.getByRole('button', { name: 'Start main' }).click();
  await page.getByLabel('Run').getByText('live busy').waitFor();
  // The loop still spins as the other example is picked: its runner is ended with its run.
  await pickExample(page, 'Notes');
  await page.getByLabel('Build').getByText('build 3 of 3').waitFor();
  await page.getByLabel('Stand-ins').getByText('notes').first().waitFor();
  expect(await page.getByLabel('Run').textContent()).toBe('none');
  expect(await page.getByLabel('Starts').getByRole('listitem').count()).toBe(0);
  await page.getByRole('button', { name: 'Start main' }).click();
  await page.getByLabel('Starts').getByText('main returned 2').waitFor();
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
      const question = document.querySelector('[aria-label=Question]')?.textContent;
      if (question !== undefined && question !== null) {
        asked.push(question);
      }
    }).observe(document.body, { subtree: true, childList: true });
  });
  // One pick straight after another, as a quick second choice makes them: the second lands
  // while the first example is still opening.
  await pickExample(page, 'Notes');
  await pickExample(page, 'Loop');
  await page.getByLabel('Build').getByText(latestBuildTaken).waitFor();
  await examplePicker(page).getByText('Loop').waitFor();
  // The picker names an example as it is picked and a build may be the one before's: the code
  // follows once the example opened, so it is waited for, never read at that instant.
  await page.locator('.view-lines').filter({ hasText: 'rounds' }).first().waitFor();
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
  await build(page);
  await page.getByLabel('Build').getByText('build 2 of 2').waitFor();
  await pickExample(page, 'Notes');
  await page
    .getByRole('status', { name: 'Question' })
    .getByText('replaces the code you edited')
    .waitFor();
  await page.getByRole('button', { name: 'Keep my code' }).click();
  expect(await page.getByRole('status', { name: 'Question' }).count()).toBe(0);
  expect(await page.locator('.view-lines').first().textContent()).toContain('41');
  await page.reload();
  await page.getByLabel('Build').getByText('build 1 of 1').waitFor();
  expect(await page.locator('.view-lines').first().textContent()).toContain('41');
  await pickExample(page, 'Notes');
  await page.getByRole('button', { name: opensAsked }).click();
  await page.getByLabel('Stand-ins').getByText('notes').first().waitFor();
  expect(await page.locator('.view-lines').first().textContent()).toContain('note');
  // A reload opens the example that was open, on its own host modules.
  await page.reload();
  await page.getByLabel('Build').getByText('build 1 of 1').waitFor();
  expect(await examplePicker(page).getByText('Notes').count()).toBe(1);
  await page.getByLabel('Stand-ins').getByText('notes').first().waitFor();
});
