/**
 * `ista dev` end to end: the built
 * executable as a process of its own on a copy of the playground's fixture project, and the page
 * it serves, the build's, in a real browser. A file edited on the disk and its build taken, one
 * edited in the page and saved, the disk's change under either, the page reaching
 * a restarted `ista dev` and starting over, and what the frame must do in either shell: `main`
 * started from the page, a held call answered in "to answer", the run walked back and forward with
 * the lines of the code marked (../frame/both-shells.test-kit.ts), and the project's files beside
 * it (../frame/code-in-shells.test-kit.ts).
 *
 * The server's own tests read it through the page's projection with no page
 * (src/cli/commands/dev/dev.slow.nightly.test.ts); here a person's presses go through the frame.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import type { Page } from 'playwright';
import { expect, it } from 'vitest';
import { devProcess, fixtureProject, freePort } from '../../src/cli/commands/dev/dev.test-kit.ts';
import {
  lockTextOf,
  manifest,
  pathLockedOf,
} from '../../src/project/packages/package-texts.test-kit.ts';
import { tempProject } from '../../test/project.test-kit.ts';
import { longTestTimeout } from '../../test/timeouts.ts';
import { browserPage } from '../browser.test-kit.ts';
import {
  editorBreakpoints,
  editorMarginPressed,
  editorMarked,
  editorValues,
} from '../editor/marks/editor-marked.test-kit.ts';
import { bothShellsTests } from '../frame/both-shells.test-kit.ts';
import {
  codeRegion,
  codeScrolled,
  fileRow,
  filesListed,
  firstLineInSight,
  tabsOpen,
} from '../frame/code/code-driven.test-kit.ts';
import { jobs, LINKED, linkedProgram, prices } from '../frame/code/linked-project.test-kit.ts';
import { codeInShellsTests } from '../frame/code-in-shells.test-kit.ts';
import {
  contextStands,
  contextsListed,
  debuggerShows,
  paceSays,
  panel,
  ready,
  runMain,
  selected,
  sideTitles,
  strip,
  timelineShown,
} from '../frame/frame-driven.test-kit.ts';
import { buildPressed, topButton } from '../frame/top-button.test-kit.ts';

const timeout = longTestTimeout;

const wide = { width: 1500, height: 1000 };

/**
 * `ista dev` running on the project at `cwd`, a copy of the fixture unless said, its program first
 * rewritten by `change`, with its page open and a way to rewrite the program again.
 */
async function running(
  change: (text: string) => string = (text) => text,
  cwd: string = fixtureProject(),
) {
  const read = () => readFileSync(join(cwd, 'main.ista'), 'utf8');
  const rewrite = (next: (text: string) => string) =>
    writeFileSync(join(cwd, 'main.ista'), next(read()));
  rewrite(change);
  const home = tempProject();
  const port = await freePort();
  const dev = await devProcess(cwd, home, port);
  const page = await browserPage(dev.address);
  await page.setViewportSize(wide);
  await ready(page);
  return { page, dev, read, rewrite, restarted: () => devProcess(cwd, home, port) };
}

const buildSaid = /^Build \d+/u;
const build = (page: Page) => page.locator('header').getByText(buildSaid);

const logLine = /log\.info\("[^"]*"\)/u;

/** The program logging `said` where it logged anything else. */
const logged = (said: string) => (text: string) => text.replace(logLine, `log.info("${said}")`);

const loop = `live async fn main() -> Int:
  let rounds = 0
  while true:
    rounds += 1
  rounds
`;

/** Runs `main` to the end of its run: the fixture's reminder outlives `main`, on a timer. */
async function ranToTheEnd(page: Page): Promise<void> {
  await runMain(page).click();
  await paceSays(page, 'The program is over.');
}

const LOST = 'Lost the connection to ista on this computer.';
const RESTARTED = 'Connected again, but the playground was restarted. This is a fresh session.';

const lastLine = /main\.ista:25$/u;

it('builds an edited file when asked and never by itself, what ran kept until then', {
  timeout,
}, async () => {
  const { page, rewrite } = await running();
  // The fixture plug-in's side panel is listed after the page's own.
  expect(await sideTitles(page)).toEqual(['Files', 'Start', 'Debugger', 'Calls', 'Outbox']);
  rewrite(logged('edited once'));
  // A file changed on disk builds nothing: the page says the build is behind, and offers Build.
  await build(page).getByText('Build 1, behind your code').waitFor();
  await buildPressed(page);
  await build(page).getByText('Build 2, up to date').waitFor();
  expect(await contextsListed(page)).toEqual([]);
  await ranToTheEnd(page);
  const logs = await panel(page, 'Logs');
  await logs.getByText('edited once').waitFor();

  rewrite(logged('edited twice'));
  // Something has run: it stays as it was, and what is shown of the old build says so.
  await build(page).getByText('Build 2, behind your code').waitFor();
  await logs.getByText('Lines may have moved').waitFor();
  expect(await logs.getByText('edited once').count()).toBe(1);
  // The file is shown as the disk holds it, which is the truth: the run's lines are the build's.
  await codeRegion(page).getByText('log.info("edited twice")').waitFor();

  await buildPressed(page);
  await build(page).getByText('Build 3, up to date').waitFor();
  await timelineShown(page);
  expect(await contextsListed(page)).toEqual([]);
  await ranToTheEnd(page);
  await (await panel(page, 'Logs')).getByText('edited twice').waitFor();
  expect(await logs.getByText('edited once').count()).toBe(0);
});

it('says its session is lost, reaches a restarted ista dev at the same address and starts over', {
  timeout,
}, async () => {
  const { page, dev, restarted } = await running();
  await ranToTheEnd(page);
  const logs = await panel(page, 'Logs');
  await logs.getByText('welcoming').waitFor();

  await dev.stop();
  await strip(page).getByText(LOST).waitFor();
  // Nothing but Try now is taken while it lasts.
  expect(await runMain(page).evaluate((button) => button.closest('[inert]') !== null)).toBe(true);
  await page.getByRole('button', { name: 'Try now' }).click();
  await strip(page).getByText(LOST).waitFor();

  const again = await restarted();
  expect(again.address).toBe(dev.address);
  expect(page.url()).toBe(dev.address);
  await strip(page).getByText(RESTARTED).waitFor({ timeout: 60_000 });
  // It starts over: nothing of the lost session's run is left, and `main` runs again.
  await logs.getByText('Nothing has run yet.').waitFor();
  await timelineShown(page);
  expect(await contextsListed(page)).toEqual([]);
  await ready(page);
  await ranToTheEnd(page);
  await (await panel(page, 'Logs')).getByText('welcoming').waitFor();
});

it('goes to a line of the project’s code from where main stands', {
  timeout,
}, async () => {
  const { page } = await running();
  await ranToTheEnd(page);
  await selected(page, 'main');
  expect((await debuggerShows(page, 'Returned')).stack).toEqual([['main', 'main.ista:25']]);
  await panel(page, 'Files');
  await fileRow(page, 'package.ista').click();
  await (await panel(page, 'Debugger')).getByRole('button', { name: lastLine }).click();
  await expect.poll(() => tabsOpen(page)).toEqual(['[main.ista]', '~package.ista~']);
  await codeRegion(page).getByText('id + sent()').waitFor();
});

bothShellsTests({
  codeMarked: editorMarked,
  codeValues: editorValues,
  marginPressed: editorMarginPressed,
  breakpoints: editorBreakpoints,
  fixture: async () => (await running()).page,
  looping: async () => (await running(() => loop)).page,
});

const UNSAVED = 'Unsaved';
const TYPED = '# typed in the page';
const saveKey = process.platform === 'darwin' ? 'Meta+s' : 'Control+s';

/** Types `text` on a line of its own at the end of the file shown. */
async function typedAtEnd(page: Page, text: string): Promise<void> {
  await codeRegion(page).locator('.monaco-editor .view-lines').click();
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+End' : 'Control+End');
  await page.keyboard.type(`\n${text}`);
}

const unsavedMarks = (page: Page): Promise<number> => page.getByTitle(UNSAVED).count();

it('marks a file edited in the page as unsaved, and writes it to the disk at the save key alone', {
  timeout,
}, async () => {
  const { page, read } = await running();
  await typedAtEnd(page, TYPED);
  // Its tab's and its row's in the files' tree.
  await expect.poll(() => unsavedMarks(page)).toBe(2);
  expect(read()).not.toContain(TYPED);
  await page.keyboard.press(saveKey);
  await expect.poll(() => unsavedMarks(page)).toBe(0);
  expect(read()).toContain(TYPED);
  // Saved, it is ahead of the build, and nothing was built of it.
  await build(page).getByText('Build 1, behind your code').waitFor();
});

it('takes in a file the disk changed while it stood unedited, and asks of one edited here', {
  timeout,
}, async () => {
  const { page, rewrite, read } = await running();
  rewrite(logged('theirs'));
  await codeRegion(page).getByText('theirs').waitFor();
  await typedAtEnd(page, TYPED);
  await expect.poll(() => unsavedMarks(page)).toBe(2);
  rewrite(logged('theirs again'));
  await strip(page).getByText('main.ista changed on the disk while you edited it here.').waitFor();
  await codeRegion(page).getByText(TYPED).waitFor();
  await page.getByRole('button', { name: 'Load the disk’s' }).click();
  await codeRegion(page).getByText('theirs again').waitFor();
  await expect.poll(() => unsavedMarks(page)).toBe(0);
  expect(read()).not.toContain(TYPED);
});

/** Scrolls past many lines, in pixels, and how long the page takes to stand after it, in milliseconds. */
const farDown = 900;
const settled = 500;

const kit = ['example.com/acme/kit', '1.0.0'] as const;

/** A project of several files on a library beside it, on disk; its folder. */
function linkedProject(): string {
  const root = tempProject({
    'shop/package.ista': manifest(
      'example.com/acme/shop',
      '1.0.0',
      '"/lib/kit": Source.Path(dir: "../kit")',
    ),
    'shop/package-lock.ista': lockTextOf([['/lib/kit', pathLockedOf(...kit, '../kit')]]),
    'shop/main.ista': linkedProgram,
    'shop/prices.ista': prices,
    'kit/package.ista': manifest(...kit),
    'kit/jobs.ista': jobs,
  });
  return join(root, 'shop');
}

it('says what is wrong in what is typed as it is typed, and takes no typing in a library’s file', {
  timeout,
}, async () => {
  const cwd = linkedProject();
  const { page } = await running(undefined, cwd);
  await typedAtEnd(page, 'fn wrong() -> Int: "no"');
  // The language server's word on the page's text: the disk holds none of it, nor any build.
  await codeRegion(page).locator('.squiggly-error').first().waitFor();
  await expect.poll(() => unsavedMarks(page)).toBe(2);

  const library = join(cwd, '../kit/jobs.ista');
  await page.getByRole('region', { name: 'Files' }).getByRole('button', { name: LINKED }).click();
  await fileRow(page, 'jobs.ista').click();
  await codeRegion(page).getByText('read only').waitFor();
  await typedAtEnd(page, TYPED);
  await page.keyboard.press(saveKey);
  expect(await codeRegion(page).getByText(TYPED).count()).toBe(0);
  // The project's edited file alone is marked still, and the library's stands as it was.
  expect(await unsavedMarks(page)).toBe(2);
  expect(readFileSync(library, 'utf8')).toBe(jobs);
});

it('hears of a file changed while ista dev was stopped, what was typed here kept', {
  timeout,
}, async () => {
  const { page, dev, rewrite, read, restarted } = await running();
  await typedAtEnd(page, TYPED);
  await expect.poll(() => unsavedMarks(page)).toBe(2);
  await dev.stop();
  rewrite(logged('while away'));
  await restarted();
  await strip(page)
    .getByText('main.ista changed on the disk while you edited it here.')
    .waitFor({ timeout: 60_000 });
  await page.getByRole('button', { name: 'Keep mine' }).click();
  await page.keyboard.press(saveKey);
  await expect.poll(() => unsavedMarks(page)).toBe(0);
  expect(read()).toContain(TYPED);
});

codeInShellsTests(async () => (await running(undefined, linkedProject())).page);

it('keeps a file scrolled where it is as another build is made', { timeout }, async () => {
  const { page, rewrite } = await running(undefined, linkedProject());
  await fileRow(page, 'prices.ista').dblclick();
  await expect.poll(() => firstLineInSight(page)).toBe(1);
  await codeScrolled(page, farDown);
  await expect.poll(() => firstLineInSight(page)).toBeGreaterThan(1);
  await page.waitForTimeout(settled);
  const left = await firstLineInSight(page);
  rewrite((text) => `${text}\nfn more() -> Int: 1\n`);
  await buildPressed(page);
  await build(page).getByText('Build 2, up to date').waitFor();
  await page.waitForTimeout(settled);
  expect(await firstLineInSight(page)).toBe(left);
});

it('lists the project’s files, and opens them, where its first build has errors', {
  timeout,
}, async () => {
  const cwd = linkedProject();
  writeFileSync(join(cwd, 'main.ista'), 'live async fn main() -> Int: "no"\n');
  const dev = await devProcess(cwd, tempProject(), await freePort());
  const page = await browserPage(dev.address);
  await page.setViewportSize(wide);
  await page.getByRole('list', { name: 'Errors in your code' }).waitFor();
  expect(await filesListed(page)).toEqual([
    'main.ista, 1 error',
    'package-lock.ista',
    'package.ista',
    'prices.ista',
  ]);
  await fileRow(page, 'prices.ista').click();
  await codeRegion(page).getByText('40').first().waitFor();
});

it('lists a file made while the program runs once that is stopped and the code built', {
  timeout,
}, async () => {
  const cwd = linkedProject();
  const { page, rewrite } = await running(undefined, cwd);
  await runMain(page).click();
  await contextStands(page, 'main, not saved, awaiting');
  writeFileSync(join(cwd, 'more.ista'), 'const more = 1\n');
  rewrite((text) => `from './more' import more\n${text.replace('price +', 'more + price +')}`);
  // The program runs on: Stop it is, through the change, and nothing is built beside it.
  await build(page).getByText('Build 1, behind your code').waitFor();
  await topButton(page, 'Stop').click();
  await buildPressed(page);
  await build(page).getByText('Build 2, up to date').waitFor();
  expect(await filesListed(page)).toContain('more.ista');
});
