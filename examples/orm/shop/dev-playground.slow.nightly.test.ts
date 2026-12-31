/**
 * The shop's playground program under `ista dev`: the built
 * executable as a process of its own in this folder, `ista dev playground`, read and driven over HTTP by the page's
 * own projection, with no browser. What only the whole shows: the manifest's `playground` program and its host
 * (package.ista), the library's panel bundled for a page, `main` started from the page, what the database's panels
 * read of a real run (tables, schema), its statements as Logs lists them among the lines the shop logged, and a
 * second start on a database that is empty again.
 *
 * The panel is read through what the page gives it (`panelSessionOf`), so a call the base no longer ties to this
 * stand-in, or words the host half no longer says, fails here. A night's: it starts a process and its runner's thread, twice the shop's run.
 */

import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { devProcess, freePort, pageAt } from '../../../src/cli/commands/dev/dev.test-kit.ts';
import { isOfLibrary } from '../../../src/foundation/language/names/code-owner.ts';
import { localAddresses, panelKey } from '../../../src/playground/page/local/local-addresses.ts';
import {
  type PanelSession,
  panelSessionOf,
} from '../../../src/playground/page/panels/panel-session.ts';
import type { Viewed } from '../../../src/playground/page/view.ts';
import { tempProject } from '../../../test/project.test-kit.ts';
import { longTestTimeout } from '../../../test/timeouts.ts';
import type { DatabaseState } from '../library/host/playground/shown.ts';

const shop = fileURLToPath(new URL('.', import.meta.url));

const standIn = 'database';

/** How long the shop's run may take: the library is a hundred modules, each statement of them recorded. */
const patience = 90_000;

/** `ista dev playground` running in the shop's own folder, and its page. */
async function running() {
  const dev = await devProcess(shop, tempProject(), await freePort(), 'playground');
  const page = pageAt(dev.address);
  /** The view once `stands`, however long the shop's run takes. */
  const until = (what: string, stands: (viewed: Viewed) => boolean) =>
    page.until(what, stands, patience);
  /** Starts `main` from the page and waits for the run it began to end. */
  const ranMain = async () => {
    const before = await until('a build to run', ({ build }) => build?.taken !== undefined);
    const main = before.build?.taken?.main ?? '';
    const started = await page.view.send({ kind: 'start', function: main, arguments: '[]' });
    if (started.kind !== 'done') {
      throw new Error(`main was not started from the page: ${JSON.stringify(started)}.`);
    }
    return until(
      'the run to end',
      ({ run }) =>
        run?.life === 'ended' && (run.run !== before.run?.run || before.run?.life !== 'ended'),
    );
  };
  /** What the Database panel gets, as the page stands. */
  const session = () =>
    panelSessionOf(
      page.view,
      standIn,
      panelKey(standIn, 'database'),
    ) as PanelSession<DatabaseState>;
  return { dev, page, until, ranMain, session };
}

const totals = (state: DatabaseState | undefined) =>
  state?.tables.map(({ name, total }) => `${name} ${total}`);

/** The shop's tables once `main` sold once on an empty database, the library's own among them. */
const sold = [
  '_orm_done 2',
  '_orm_migrations 2',
  'customers 1',
  'order_lines 2',
  'orders 1',
  'products 2',
];

const declared = ['customers', 'order_lines', 'orders', 'products'];

/** What the host half says a statement that wrote gave. */
const gave = /^\d+ rows? written$/u;

/** A module of the shop's own, none of the library's. */
const shopsOwn = /^\/pkg\//u;

describe("ista dev on the shop's playground program", { timeout: 2 * longTestTimeout }, () => {
  it('shows the schema over an empty database, then the tables and statements of main started from the page, and starts clean again', async () => {
    const { dev, page, until, ranMain, session } = await running();

    // Before anything ran: the stand-in is there, its database empty, the program's schema already drawn.
    const loaded = await until(
      'the stand-in to publish',
      ({ standIns }) => standIns.get(standIn)?.state !== undefined,
    );
    expect(loaded.run?.refused, 'no start is refused').toBeUndefined();
    expect(loaded.build?.taken?.main, 'the playground program has a main to start').toBeDefined();
    expect(session().state).toMatchObject({ dialect: 'SQLite', tables: [] });
    expect(session().state?.problem).toBeUndefined();
    expect(session().state?.declared.map(({ name }) => name)).toEqual(declared);
    const references = session()
      .state?.declared.flatMap(({ name, columns }) =>
        columns.map((column) => `${name}.${column.name} -> ${column.references?.table}`),
      )
      .filter((line) => !line.endsWith('undefined'));
    expect(references, 'the references a diagram draws its lines from').toEqual(
      expect.arrayContaining(['orders.customer_id -> customers', 'order_lines.order_id -> orders']),
    );

    // The library's panel, bundled for the page with React and the kit left to it.
    const panel = await fetch(
      new URL(localAddresses.panel(panelKey(standIn, 'database'), 0), dev.address),
    );
    expect(panel.status, "the Database panel's bundle").toBe(200);
    const bundle = await panel.text();
    expect(bundle, 'the panel draws the schema').toContain('The schema: ');
    expect(bundle, 'a panel holds no driver').not.toContain('node:sqlite');

    const first = await ranMain();
    expect(first.run?.end).toEqual({ how: 'finished' });
    // The receipt `main` gives: its order, and a total the record tells as the decimal it is.
    const receipt = JSON.stringify(first.starts.get('main')?.returned);
    expect(receipt).toContain('{"name":"order","value":{"kind":"int","text":"1"}}');
    expect(receipt).toContain('{"name":"total","value":{"kind":"decimal","text":"84.8"}}');

    // Tables: what the database holds, with rows of a first page.
    expect(totals(session().state)).toEqual(sold);
    const products = session().state?.tables.find(({ name }) => name === 'products');
    expect(products?.rows).toHaveLength(2);
    expect(products?.rows.flat()).toEqual(expect.arrayContaining(['lamp', 'chair']));

    // Statements: the recorded calls of the library's `execute`, each a line of Logs by what the part says of it.
    const statements = session().calls.filter(({ words }) => words?.listed === 'logs');
    expect(statements.length, 'the statements of the migrations and the purchase').toBeGreaterThan(
      10,
    );
    expect(
      session().calls.filter(
        ({ words }) => words?.listed !== 'logs' && words?.listed !== 'nowhere',
      ),
      'none of its calls is listed in Calls',
    ).toEqual([]);
    const sqlOf = ({ words }: (typeof statements)[number]) => words?.title ?? '';
    const insert = statements.find((call) => sqlOf(call).startsWith('insert into "order_lines"'));
    expect(insert, 'the purchase wrote its lines').toBeDefined();
    expect(insert?.words, 'what it gave').toMatchObject({ noun: 'statement' });
    expect(insert?.words?.result, 'what it gave').toMatch(gave);
    expect(insert?.words?.failed).toBeUndefined();
    expect(insert?.by, 'the context that ran it').toEqual({ context: 'purchase' });
    for (const call of statements) {
      // Run at one line of the library's, and led to by a line of the shop's own, which is what its row shows.
      expect(
        call.site !== undefined && isOfLibrary(call.site.module),
        `the line \`${sqlOf(call)}\` was run at`,
      ).toBe(true);
      expect(call.authorSite?.module, `the line that led to \`${sqlOf(call)}\``).toMatch(shopsOwn);
    }
    // Each statement of the purchase leads to the line of the purchase that wrote it, not all to one.
    expect(insert?.authorSite?.module).toBe('/pkg/purchase');
    const order = statements.find((call) => sqlOf(call).startsWith('insert into "orders"'));
    expect(order?.authorSite?.module).toBe('/pkg/purchase');
    expect(order?.authorSite?.line).toBeLessThan(insert?.authorSite?.line ?? 0);
    // In the run's one order with the lines logged: a migration's statements stand before the line saying it applied.
    const applied = first.logs.find(({ text }) => text === 'Applied 0001_initial');
    const created = statements.find((call) => sqlOf(call).startsWith('create table'));
    expect(created?.order).toBeLessThan(applied?.order ?? 0);
    expect(insert?.order).toBeGreaterThan(applied?.order ?? 0);

    // Once the run ended the part answers no more: the panel has what was last published.
    expect(
      await page.view.send({
        kind: 'standIn',
        id: standIn,
        command: { kind: 'rows', table: 'products', page: 0 },
      }),
    ).toMatchObject({ kind: 'refused' });

    // A clean start: the migrations are applied again, and the first order is the first again.
    const second = await ranMain();
    expect(second.run?.run).not.toBe(first.run?.run);
    expect(second.run?.end).toEqual({ how: 'finished' });
    expect(JSON.stringify(second.starts.get('main')?.returned)).toContain(
      '{"name":"order","value":{"kind":"int","text":"1"}}',
    );
    expect(second.logs.map(({ text }) => text)).toContain('Applied 0001_initial');
    expect(totals(session().state)).toEqual(sold);
    expect(session().calls.filter(({ words }) => words?.listed === 'logs')).toHaveLength(
      statements.length,
    );
  });
});
