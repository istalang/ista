/**
 * The ORM's page in a real browser: the shop's
 * playground program in the page's own frame, its session and its runner each a worker, on SQLite's WebAssembly build.
 * What only a browser shows: the library's host module and panel held by the page's bundle at the addresses the
 * example lists them at, the database listed under the files and opened as a tab of the main area (its schema, a
 * table's rows by its tab or its box), its statements as lines of Logs among what the shop logged, and a second run on
 * a database that is empty again, since a new runner is a new worker.
 *
 * Driven and read as a person does it, by the frame's own kit (playground/frame/frame-driven.test-kit.ts).
 */

import { openedPage } from 'ista-playground/browser.test-kit';
import { editorMarked } from 'ista-playground/editor/marks/editor-marked.test-kit';
import {
  control,
  paceSays,
  panel,
  ready,
  runMain,
  selected,
  selectedTrack,
  showPath,
  steppedByKey,
  timelineShown,
  walkedBack,
  walkedOn,
} from 'ista-playground/frame/frame-driven.test-kit';
import { draggedSlowly, placesStepped } from 'ista-playground/frame/line-dragged.test-kit';
import { lookedAtFirst } from 'ista-playground/frame/places-walked.test-kit';
import { expect, it } from 'vitest';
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

/** The tabs of the database's panel: `Schema`, then each table with its total, `orders 1`. */
const tabsListed = (database: Locator) =>
  database
    .getByRole('radiogroup', { name: 'What is shown' })
    .getByRole('radio')
    .evaluateAll((radios) => radios.map((radio) => radio.textContent ?? ''));

/** The database opened from its row under the files: its panel in the main area. */
async function databaseOpened(page: Page): Promise<Locator> {
  const listed = await panel(page, 'Databases');
  await listed.getByRole('button', { name: mainListed }).click();
  const database = page.getByRole('article', { name: 'Database', exact: true });
  await database.waitFor();
  return database;
}

const mainListed = /^main/u;
const schemaDrawn = 'The schema: customers, order_lines, orders, products';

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
const wroteTwo = /2 rows written/u;
const lineOfPurchase = /purchase\.ista:\d+/u;
const lineOfShop = /(?:main|migrate|playground|purchase)\.ista:\d+/u;
const isStatement = /^\S+\s*statement/u;

const databasesHead = /^Databases/u;

const sold = ['Schema', 'customers 1', 'order_lines 2', 'orders 1', 'products 2'];

/** The page on the shop, its build taken and its stand-in loaded, nothing run. */
const opened = async () => shopReady(await openedPage('orm/index.html', config));

/** `page` once the shop's build is taken and its stand-in loaded. */
async function shopReady(page: Page): Promise<Page> {
  await page.setViewportSize(wide);
  await page.locator('.monaco-editor').first().waitFor({ timeout: patience });
  await runMain(page).and(page.locator(':enabled')).waitFor({ timeout: patience });
  await ready(page);
  // Its stand-in is listed once the runner loaded the library's host module, which a busy machine
  // takes longer over than the kit waits for a panel: waited for here, under the files as it opens.
  await page
    .getByRole('button', { name: databasesHead })
    .and(page.locator('[aria-expanded]'))
    .waitFor({ timeout: patience });
  return page;
}

it('shows the shop on a database in the page: listed under the files, its schema first, its statements in Logs, clean at every start', {
  timeout: 3 * longTestTimeout,
}, async () => {
  const page = await opened();

  // Before anything ran: an empty database under the files, opening on the schema the program declares.
  const listed = await panel(page, 'Databases');
  await listed.getByText('empty').waitFor();
  const database = await databaseOpened(page);
  expect(
    await page.getByRole('button', { name: 'main', exact: true, pressed: true }).count(),
    'its tab, named by the database',
  ).toBe(1);
  await expect
    .poll(() => tabsListed(database))
    .toEqual(['Schema', 'customers 0', 'order_lines 0', 'orders 0', 'products 0']);
  await database.getByRole('img', { name: schemaDrawn }).waitFor();
  expect(await database.locator('svg path').count(), 'a line a reference').toBeGreaterThan(1);
  await database.getByRole('radio', { name: 'orders 0' }).click();
  await database.getByText('The table is declared, and no migration has made it yet.').waitFor();

  await ranToTheEnd(page);
  await listed.getByText('4 tables').waitFor();

  // Statements: lines of Logs, in the run's order among what the shop logged, none of them listed in Calls.
  const logs = await panel(page, 'Logs');
  const lines = await logs.getByRole('listitem').allTextContents();
  const statements = lines.filter((line) => isStatement.test(line));
  expect(statements.length).toBeGreaterThan(10);
  const written = statements.find((line) => line.includes('insert into "order_lines"')) ?? '';
  expect(written).toMatch(wroteTwo);
  expect(written, 'its line in the shop').toMatch(lineOfPurchase);
  // Every statement runs at one line of the library's: each row names the line of the shop that led to it.
  expect(statements.filter((row) => !lineOfShop.test(row))).toEqual([]);
  const applied = lines.findIndex((line) => line.includes('Applied 0001_initial'));
  const created = lines.findIndex((line) => line.includes('create table'));
  expect(created, 'a migration ran its statements before it was said applied').toBeGreaterThan(-1);
  expect(created).toBeLessThan(applied);
  expect(lines.findIndex((line) => line.includes('insert into "order_lines"'))).toBeGreaterThan(
    applied,
  );
  const calls = await panel(page, 'Calls');
  expect(await calls.getByText('insert into').count(), 'no statement is a call listed').toBe(0);

  // Tables: what the database holds, the rows of a first page with their total, by a tab or from the schema.
  await expect.poll(() => tabsListed(database)).toEqual(sold);
  await database.getByRole('radio', { name: 'products 2' }).click();
  await database.getByText('Rows 1 to 2 of 2').waitFor();
  expect(await database.getByRole('table').textContent()).toContain('lamp');
  await database.getByRole('radio', { name: 'Schema' }).click();
  await database.getByRole('button', { name: 'Rows of orders' }).click();
  await database.getByText('Rows 1 to 1 of 1').waitFor();
  // Opened again from its row, it shows the schema again; a table chosen then holds into the next run.
  await (await panel(page, 'Databases')).getByRole('button', { name: mainListed }).click();
  await database.getByRole('img', { name: schemaDrawn }).waitFor();
  await database.getByRole('radio', { name: 'orders 1' }).click();

  // A clean start: the database is empty again, so the same one order is written.
  await timelineShown(page);
  await ranToTheEnd(page);
  await expect.poll(() => tabsListed(database)).toEqual(sold);
  await database.getByText('Rows 1 to 1 of 1').waitFor();
});

/** Where the program applies its migrations, in the module Vite serves its text as (`?raw`, a string's escapes). */
const migrating = / {2}if await apply\(.*?panic\(`\$\{why\}\.`\)\\n/u;

const programServed = /\/shop\/playground\.ista/u;

/** The shop with its migrations left out, so the first statement of its purchase names a table there is none of. */
async function openedUnmigrated(): Promise<Page> {
  const page = await openedPage('orm/index.html', config);
  await page.route(programServed, async (route) => {
    const response = await route.fetch();
    const served = await response.text();
    const body = served.replace(migrating, '');
    if (body === served) {
      throw new Error('The program applies its migrations in other words: none were left out.');
    }
    await route.fulfill({ response, body });
  });
  await page.reload();
  return shopReady(page);
}

const behind = (row: Locator) => row.evaluate((drawn) => getComputedStyle(drawn).backgroundColor);

it('shows a statement the database refused as a red line of Logs, and as no call', {
  timeout: longTestTimeout,
}, async () => {
  const page = await openedUnmigrated();
  await ranToTheEnd(page);
  const logs = await panel(page, 'Logs');
  const refused = logs.getByRole('button', { name: 'no such table: _orm_done' });
  await refused.waitFor();
  expect(await refused.textContent()).toMatch(lineOfPurchase);
  // Red as a row (the drawing's `.lr.bad`), told from the panel's own ground, with the pointer elsewhere.
  await page.mouse.move(0, 0);
  expect(await behind(refused), 'the row is tinted, not its words alone').not.toBe(
    'rgba(0, 0, 0, 0)',
  );
  const calls = await panel(page, 'Calls');
  expect(await calls.getByText('_orm_done').count(), 'no statement is a call listed').toBe(0);
});

/**
 * Whether the code pane says the file it shows is a library's, the ORM's or the std, which is one
 * like any other. Read in the main area alone: a row of the Debugger's stack says whose a library's
 * frame is too, cut to nothing where it has no room.
 */
const inLibrary = (page: Page) =>
  page.getByLabel('Main area').getByText(ofLibrary).first().isVisible();
/** An await's row of the debugger standing in the library. */
const awaitInside = /^\d+\s*Awaiting .* \w+\.ista:\d+, library orm /u;
const ofLibrary = /^library (?:orm|std)\b/u;
const stoodOn = /:(?:replay|at)$/u;
const boxedInLibrary = /^library \d+:(?:replay|at)$/u;
const boxedInTheShop = /^\d+:(?:replay|at)$/u;
/** A line of a file that is neither of the shop's. */
const ofLibraryFile = /^(?!main\.|purchase\.)\w+\.ista:\d+$/u;
const everyAwait = /^At every await/u;
const stepOut = /^Step out: /u;
const ofMain = /^main, /u;
const ofTheShop = /^(?:main|purchase)\.ista/u;
/** More presses than there are lines of the shop's own at its beginning. */
const enough = 12;

/** What one place shows of the code: the line boxed, and whether it is a library's. */
async function lineShown(page: Page): Promise<string> {
  const boxed = (await editorMarked(page)).find((mark) => stoodOn.test(mark));
  return `${(await inLibrary(page)) ? 'library ' : ''}${boxed ?? 'none'}`;
}

it('moves over the shop’s own lines, both ways, whatever its library ran', {
  timeout: 3 * longTestTimeout,
}, async () => {
  const page = await opened();
  await ranToTheEnd(page);
  // Back over everything the record holds: the program's own file or the purchase's, and of the
  // library's none, hidden as it is: a job that is its function ends inside it (once.ista), which
  // is no place, no line of the shop's having called it.
  const back = await walkedBack(page);
  expect(back.length).toBeGreaterThan(20);
  // Where a context had only begun it stands on no line, which the page says in words.
  const lines = back.flatMap(({ stack }) => stack.slice(0, 1).map(([, at]) => at));
  const files = lines.filter((at) => at !== '').map((at) => at.split(':')[0]);
  expect(new Set(files)).toEqual(new Set(['main.ista', 'purchase.ista']));
  expect(await inLibrary(page)).toBe(false);
  // The way on shows the same again.
  expect(await walkedOn(page, back.length - 1)).toEqual(back.toReversed().slice(1));
  // A slow drag over it all stands at every place the steps do.
  const stepped = await placesStepped(page, ['F10', 'F11'], 12);
  const dragged = await draggedSlowly(page);
  expect([...stepped].filter((place) => !dragged.has(place))).toEqual([]);
  // A save made in the library is gone to from its row, whatever the line passes over: it stands
  // on the shop's line that called the library while that is hidden, and on its own once shown.
  await selected(page, 'main');
  const inside = (await panel(page, 'Debugger')).getByRole('button', { name: awaitInside }).first();
  await inside.click();
  await expect.poll(() => lineShown(page)).toMatch(boxedInTheShop);
  await showPath(page, '/lib');
  await expect.poll(() => lineShown(page)).toMatch(boxedInLibrary);
});

it('steps the shop from its beginning, into its library only when asked, and out of it', {
  timeout: 3 * longTestTimeout,
}, async () => {
  const page = await opened();
  await (await panel(page, 'Debugger')).getByRole('button', { name: everyAwait }).click();
  await runMain(page).click();
  await control(page, stepOut).and(page.locator(':enabled')).waitFor({ timeout: patience });
  /** Steps by `key` until the innermost line is where `stands` says; the line come to. */
  const until = async (key: string, stands: RegExp): Promise<string> => {
    let at = '';
    for (let press = 0; press < enough && !stands.test(at); press += 1) {
      // biome-ignore lint/performance/noAwaitInLoops: a person steps one at a time.
      at = (await steppedByKey(page, key)).stack[0]?.[1] ?? '';
      expect(await selectedTrack(page)).toMatch(ofMain);
    }
    return at;
  };
  // Paused where `main` first waits, inside the library, which is hidden: the present stands on
  // the shop's own line that called it, and out leads to one too.
  await expect.poll(() => lineShown(page)).toMatch(boxedInTheShop);
  const first = await until('Shift+F11', ofTheShop);
  expect(first).toMatch(ofTheShop);
  // Over: the shop's own lines alone, what the library does for each let through.
  const second = (await steppedByKey(page, 'F10')).stack[0]?.[1];
  expect(second).toMatch(ofTheShop);
  expect(second).not.toBe(first);
  // Into, once asked to, from the first line `main` ran: a library's lines are stood on, and out
  // leads back. Where `main` stands now it only waits, its context and the jobs streams of
  // their own, so nothing of its own is left to step into.
  await showPath(page, '/lib');
  await showPath(page, '/std');
  await lookedAtFirst(page);
  expect(await until('F11', ofLibraryFile)).toMatch(ofLibraryFile);
  await expect.poll(() => lineShown(page)).toMatch(boxedInLibrary);
  expect(await until('Shift+F11', ofTheShop)).toMatch(ofTheShop);
  await expect.poll(() => inLibrary(page)).toBe(false);
});
