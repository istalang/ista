/**
 * The ORM's page in a real browser: the shop's
 * playground program in the page's own frame, its session and its runner each a worker, on SQLite's WebAssembly build.
 * What only a browser shows: the library's host module and panel held by the page's bundle at the addresses the
 * example lists them at, the Database panel drawn from a real run (tables, statements, schema), and a second run on a
 * database that is empty again, since a new runner is a new worker.
 *
 * Driven and read as a person does it, by the frame's own kit (playground/frame/frame-driven.test-kit.ts).
 */

import { expect, it } from 'vitest';
import { openedPage } from '../../../playground/browser.test-kit.ts';
import {
  paceSays,
  panel,
  ready,
  runMain,
  steppedBack,
  tab,
  tabTitles,
  timeline,
  walkedBack,
  walkedForward,
} from '../../../playground/frame/frame-driven.test-kit.ts';
import { editorMarked } from '../../../playground/web/testing/editor-marked.test-kit.ts';
import { longTestTimeout } from '../../../test/timeouts.ts';
import { browserConfig } from '../../vite.config.ts';

const examples = new URL('../../', import.meta.url).pathname;

/** The examples' pages served as their own dev server serves them, the other examples' backends left out. */
const config = { ...browserConfig, root: examples };

// The browser's own types, by the kit that opens it: the examples' package installs no browser.
type Page = Awaited<ReturnType<typeof openedPage>>;
type Locator = Awaited<ReturnType<typeof panel>>;

const wide = { width: 1500, height: 1000 };

/** How long the shop's run may take in a page: the library is a hundred modules to build and to record. */
const patience = 90_000;

const OVER = 'The program is over.';

/** The view of the Database panel named `name`, chosen. */
const view = (database: Locator, name: string) =>
  database.getByRole('radiogroup', { name: 'What is shown' }).getByRole('radio', { name }).click();

/** The tables the panel lists, each with its total: `orders 1`. */
const tablesListed = (database: Locator) =>
  database
    .getByRole('radiogroup', { name: 'The table shown' })
    .getByRole('radio')
    .evaluateAll((radios) => radios.map((radio) => radio.textContent ?? ''));

/** Runs `main` to the end of its run. */
async function ranToTheEnd(page: Page): Promise<void> {
  const over = page.getByRole('region', { name: 'Timeline' }).getByText(OVER).first();
  await runMain(page).click();
  // Said of the run before, it goes as this one begins.
  await over.waitFor({ state: 'hidden' });
  await over.waitFor({ timeout: patience });
  await paceSays(page, OVER);
}

/** What the host half says of the purchase's two lines, and where the page says they were written. */
const wroteTwo = /2 rows written, [\d.]+ ms/u;
const lineOfPurchase = /purchase\.ista:\d+/u;
const lineOfShop = /(?:main|migrate|playground|purchase)\.ista:\d+/u;

const sold = ['customers 1', 'order_lines 2', 'orders 1', 'products 2'];

/** The page on the shop, its build taken and its stand-in loaded, nothing run. */
async function opened(): Promise<Page> {
  const page = await openedPage('orm/index.html', config);
  await page.setViewportSize(wide);
  await page.locator('.monaco-editor').first().waitFor({ timeout: patience });
  await runMain(page).and(page.locator(':enabled')).waitFor({ timeout: patience });
  await ready(page);
  // The stand-in's tab is listed once its host module is loaded: SQLite's WebAssembly build, in the runner.
  await tab(page, 'Database').waitFor({ timeout: patience });
  return page;
}

it('shows the shop on a database in the page: its schema first, then the tables and statements of a run, clean at every start', {
  timeout: 3 * longTestTimeout,
}, async () => {
  const page = await opened();
  expect(await tabTitles(page)).toContain('Database');

  // Before anything ran: an empty database, and the schema the program declares.
  const database = await panel(page, 'Database');
  await database.getByText('The table is declared, and no migration has made it yet.').waitFor();
  await expect
    .poll(() => tablesListed(database))
    .toEqual(['customers 0', 'order_lines 0', 'orders 0', 'products 0']);
  await view(database, 'Schema');
  await database
    .getByRole('img', { name: 'The schema: customers, order_lines, orders, products' })
    .waitFor();
  expect(await database.locator('svg path').count(), 'a line a reference').toBeGreaterThan(1);
  await view(database, 'Statements');
  await database.getByText('No statements yet').waitFor();

  await ranToTheEnd(page);

  // Statements: SQL, what each gave and how long it took, and where it was run.
  const statements = database.getByRole('listitem');
  expect(await statements.count()).toBeGreaterThan(10);
  const written = statements.filter({ hasText: 'insert into "order_lines"' }).first();
  expect(await written.textContent()).toMatch(wroteTwo);
  expect(await written.textContent(), 'its line in the shop').toMatch(lineOfPurchase);
  // Every statement runs at one line of the library's: each row names the line of the shop that led to it.
  const rows = await statements.allTextContents();
  expect(rows.filter((row) => !lineOfShop.test(row))).toEqual([]);

  // Tables: what the database holds, the rows of a first page with their total.
  await view(database, 'Tables');
  await expect.poll(() => tablesListed(database)).toEqual(sold);
  await database.getByRole('radio', { name: 'products 2' }).click();
  await database.getByText('Rows 1 to 2 of 2').waitFor();
  expect(await database.getByRole('table').textContent()).toContain('lamp');

  // A clean start: the database is empty again, so the same one order is written.
  await ranToTheEnd(page);
  await expect.poll(() => tablesListed(database)).toEqual(sold);
  await database.getByRole('radio', { name: 'orders 1' }).click();
  await database.getByText('Rows 1 to 1 of 1').waitFor();
});

/** Whether the code pane says the file it shows is the library's. */
const inLibrary = (page: Page) => page.getByText(ofLibrary).first().isVisible();
/** An await's row of the debugger standing in the library. */
const awaitInside = /^\d+\s*Awaiting .*, \w+\.ista:\d+, library orm /u;
const ofLibrary = /^library orm /u;
const boxedInLibrary = /^library \d+:replay$/u;
const lineOfFile = /^\w+\.ista:\d+$/u;
const ofTheShop = /^(?:main|purchase)\.ista/u;
/** More presses than there are places of the shop's own at the end of its run. */
const enough = 10;
const throughLibraries = 'Step through libraries';

/** What one place shows of the code: the line boxed, and whether it is the library's. */
async function lineShown(page: Page): Promise<string> {
  const boxed = (await editorMarked(page)).find((mark) => mark.endsWith(':replay'));
  return `${(await inLibrary(page)) ? 'library ' : ''}${boxed ?? 'none'}`;
}

it('walks the shop over the library’s lines, both ways, and through them when asked', {
  timeout: 3 * longTestTimeout,
}, async () => {
  const page = await opened();
  await ranToTheEnd(page);
  const walk = timeline(page).getByRole('button', { name: throughLibraries });
  expect(await walk.getAttribute('aria-pressed')).toBe('false');

  // Back over everything the record holds: the program's own file or the purchase's, never the library's.
  const back = await walkedBack(page);
  expect(back.length).toBeGreaterThan(20);
  // Where a context had only begun it stands on no line, which the page says in words.
  const lines = back.flatMap(({ stack }) => stack.slice(0, 1).map(([, at]) => at));
  const files = lines.filter((at) => at !== '').map((at) => at.split(':')[0]);
  expect(new Set(files)).toEqual(new Set(['main.ista', 'purchase.ista']));
  expect(await inLibrary(page)).toBe(false);
  // Forward shows the same again.
  expect(await walkedForward(page, back.length - 1)).toEqual(back.toReversed().slice(1));
  await expect.poll(() => lineShown(page)).toBe('20:replay');

  // Asked to, Back from the end of the run steps into the library, its file and line shown as whose they are.
  await walk.click();
  let stoodAt = 'main.ista:20';
  for (let press = 0; press < enough && ofTheShop.test(stoodAt); press += 1) {
    // biome-ignore lint/performance/noAwaitInLoops: a person steps one at a time.
    stoodAt = (await steppedBack(page)).stack[0]?.[1] ?? '';
  }
  expect(stoodAt).toMatch(lineOfFile);
  expect(stoodAt).not.toMatch(ofTheShop);
  await expect.poll(() => lineShown(page)).toBe(`library ${stoodAt.split(':')[1]}:replay`);
  // A save made in the library is gone to from its row, whatever the walk passes over.
  await walk.click();
  // The line stood on stays as it is; Back from it is to the shop's own code again.
  await expect.poll(() => lineShown(page)).toMatch(boxedInLibrary);
  await steppedBack(page);
  await expect.poll(() => inLibrary(page)).toBe(false);
  const inside = (await panel(page, 'Debugger')).getByRole('button', { name: awaitInside }).first();
  await inside.click();
  await expect.poll(() => lineShown(page)).toMatch(boxedInLibrary);
});
