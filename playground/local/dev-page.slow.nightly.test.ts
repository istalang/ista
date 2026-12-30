/**
 * `ista dev` end to end: the built
 * executable as a process of its own on a copy of the playground's fixture project, and the page
 * it serves, the build's, in a real browser. A file edited and its build taken, the page reaching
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
import type { Page } from 'playwright';
import { expect, it } from 'vitest';
import { devProcess, fixtureProject, freePort } from '../../src/cli/commands/dev/dev.test-kit.ts';
import {
  lockTextOf,
  manifest,
  pathLockedOf,
} from '../../src/project/packages/packages.test-kit.ts';
import { tempProject } from '../../test/project.test-kit.ts';
import { longTestTimeout } from '../../test/timeouts.ts';
import { browserPage } from '../browser.test-kit.ts';
import { bothShellsTests } from '../frame/both-shells.test-kit.ts';
import { codeRegion, fileRow, tabsOpen } from '../frame/code/code-driven.test-kit.ts';
import { jobs, linkedProgram, prices } from '../frame/code/linked-project.test-kit.ts';
import { codeInShellsTests } from '../frame/code-in-shells.test-kit.ts';
import {
  contextsListed,
  debuggerShows,
  paceSays,
  panel,
  ready,
  runMain,
  selected,
  strip,
  tabTitles,
} from '../frame/frame-driven.test-kit.ts';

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
  const rewrite = (next: (text: string) => string) =>
    writeFileSync(join(cwd, 'main.ista'), next(readFileSync(join(cwd, 'main.ista'), 'utf8')));
  rewrite(change);
  const home = tempProject();
  const port = await freePort();
  const dev = await devProcess(cwd, home, port);
  const page = await browserPage(dev.address);
  await page.setViewportSize(wide);
  await ready(page);
  return { page, dev, rewrite, restarted: () => devProcess(cwd, home, port) };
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

it('takes the build of an edited file: by itself while nothing ran, then once the person switches', {
  timeout,
}, async () => {
  const { page, rewrite } = await running();
  // The fixture plug-in's panels are listed under the frame's own.
  expect(await tabTitles(page)).toEqual([
    'Start',
    'Debugger',
    'Logs',
    'Calls',
    'To answer',
    'Clock',
    'Outbox',
    'Held mail',
  ]);
  rewrite(logged('edited once'));
  await build(page).getByText('Build 2, up to date').waitFor();
  await ranToTheEnd(page);
  const logs = await panel(page, 'Logs');
  await logs.getByText('edited once').waitFor();

  rewrite(logged('edited twice'));
  // Something has run: the next build is offered, and what is shown of the old one says so.
  await strip(page).getByText('Build 3 is ready.').waitFor();
  await build(page).getByText('Build 2, build 3 is ready').waitFor();
  await logs.getByText('Lines may have moved').waitFor();
  expect(await logs.getByText('edited once').count()).toBe(1);
  // The file as it is now is read from the project, read only.
  await codeRegion(page).getByText('log.info("edited twice")').waitFor();

  await page.getByRole('button', { name: 'Switch to build 3' }).click();
  await build(page).getByText('Build 3, up to date').waitFor();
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
  expect(await contextsListed(page)).toEqual([]);
  await logs.getByText('Nothing logged').waitFor();
  await ready(page);
  await ranToTheEnd(page);
  await logs.getByText('welcoming').waitFor();
});

it('goes to a line of the project’s code from where main stands', {
  timeout,
}, async () => {
  const { page } = await running();
  await ranToTheEnd(page);
  await selected(page, 'main');
  expect((await debuggerShows(page, 'Ended')).stack).toEqual([['main', 'main.ista:25']]);
  await fileRow(page, 'package.ista').click();
  await (await panel(page, 'Debugger')).getByRole('button', { name: lastLine }).click();
  await expect.poll(() => tabsOpen(page)).toEqual(['[main.ista]', '~package.ista~']);
  await codeRegion(page).getByText('id + sent()').waitFor();
});

/** The lines the code marks, each as `line:mark`, the lines a replay did not run left out. */
const codeMarked = (page: Page): Promise<readonly string[]> =>
  codeRegion(page)
    .locator('[data-mark]')
    .evaluateAll((lines) =>
      lines
        .map((line) => `${line.getAttribute('data-line')}:${line.getAttribute('data-mark')}`)
        .filter((marked) => !marked.endsWith(':dim')),
    );

/** The values the code writes beside its lines. */
const codeValues = (page: Page): Promise<readonly string[]> =>
  codeRegion(page)
    .locator('[data-line] [data-value]')
    .evaluateAll((all) => all.map((value) => value.textContent ?? ''));

bothShellsTests({
  codeMarked,
  codeValues,
  fixture: async () => (await running()).page,
  looping: async () => (await running(() => loop)).page,
});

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

codeInShellsTests(async () => (await running(undefined, linkedProject())).page);
