/**
 * A project's playground as `ista dev` composes it (dev-playground.ts), in this process: the
 * watch, the builds, the panels and the server together, on a runner in the test's own thread.
 * What the night's test of the built executable shows whole (dev.slow.nightly.test.ts), a day's
 * run holds here: a file changed on disk reaches the page, as a build or as a panel to load again.
 */

import { describe, expect, it } from 'vitest';
import { whenTestDone } from '../../../../test/teardowns.ts';
import { localAddresses, panelKey } from '../../../playground/page/local-addresses.ts';
import { startedFixture } from './dev-playground.test-kit.ts';

const outbox = panelKey('mail', 'outbox');
const held = panelKey('mail', 'held');

describe("a project's playground", () => {
  it('offers the build of a source file edited on disk, its files with it', async () => {
    const { page, rewrite, failures } = await startedFixture();
    const first = await page.until('the first build', ({ build }) => build?.taken !== undefined);
    const main = first.build?.taken?.main ?? '';
    const begun = await page.view.send({ kind: 'start', function: main, arguments: '[]' });
    expect(begun).toMatchObject({ kind: 'done' });
    await page.until('the run to end', ({ run }) => run?.life === 'ended');

    rewrite('main.ista', (text) => text.replace('id + sent()', 'id + sent() + 40'));
    const offered = await page.until(
      'the edited build',
      ({ build }) => build?.offered !== undefined,
    );
    expect(offered.build?.offered).toMatchObject({
      number: 2,
      files: [{ path: 'main.ista', module: '/pkg/main' }, { path: 'package.ista' }],
    });
    expect(offered.build?.taken?.number).toBe(1);
    expect(failures).toEqual([]);
  });

  it('says a build is being made from an edit until it is made, and offers none of a text put back', async () => {
    const { page, rewrite, failures } = await startedFixture();
    const first = await page.until('the first build', ({ build }) => build?.taken !== undefined);
    const main = first.build?.taken?.main ?? '';
    await page.view.send({ kind: 'start', function: main, arguments: '[]' });
    await page.until('the run to end', ({ run }) => run?.life === 'ended');
    /** Every state of the builds the page heard, in order: `making` and the build offered. */
    const heard: string[] = [];
    const said = () => {
      const { making, offered, taken } = page.view.get().build ?? {};
      const state = `${taken?.number} ${making === true ? 'making' : 'made'} ${offered?.number}`;
      if (heard.at(-1) !== state) {
        heard.push(state);
      }
    };
    whenTestDone(page.view.subscribe(said));

    rewrite('main.ista', (text) => text.replace('id + sent()', 'id + sent() + 40'));
    await page.until('the edited build', ({ build }) => build?.offered !== undefined);
    // Said under way while build 1 is still the one in use, before the new one is offered.
    expect(heard).toEqual(['1 making undefined', '1 made 2']);

    rewrite('main.ista', (text) => text.replace('id + sent() + 40', 'id + sent()'));
    const back = await page.until(
      'the build of the text put back',
      ({ build }) => build?.latest === 3 && build.making === false,
    );
    // The text of the build in use: made, counted, and none to switch to, the one offered gone.
    expect(back.build).toMatchObject({ taken: { number: 1 }, stale: false });
    expect(back.build?.offered).toBeUndefined();
    expect(heard.slice(2)).toEqual(['1 making 2', '1 made undefined']);
    expect(failures).toEqual([]);
  });

  it('tells the page of a panel whose file was edited, that panel alone, and bundles it again', async () => {
    const { page, rewrite, fetched, failures } = await startedFixture();
    await page.until('the stand-in', ({ standIns }) => standIns.has('mail'));
    expect((await fetched(localAddresses.panel(outbox, 0))).text).toContain('Leave the next to me');
    const other = await fetched(localAddresses.panel(held, 0));
    expect(other.status).toBe(200);

    rewrite('host/outbox-panel.ts', (text) =>
      text.replace('Leave the next to me', 'Hold the next'),
    );
    const changed = await page.until('the panel told changed', ({ panels }) => panels.size > 0);
    expect([...changed.panels]).toEqual([[outbox, 1]]);
    expect((await fetched(localAddresses.panel(outbox, 1))).text).toContain('Hold the next');
    expect((await fetched(localAddresses.panel(held, 1))).text).toBe(other.text);
    // A panel's file is no source of the program: no build was made of its edit.
    expect(page.view.get().build?.offered).toBeUndefined();
    expect(failures).toEqual([]);
  });

  it("builds one stylesheet over the page's classes and a bundled panel's, found the one way", async () => {
    const { page, fetched } = await startedFixture();
    await page.until('the stand-in', ({ standIns }) => standIns.has('mail'));
    // The page's, read off its built script and its HTML; no panel's before one is bundled.
    const alone = await fetched(localAddresses.stylesheet(0));
    expect(alone.text).toContain('.hidden');
    expect(alone.text).toContain('.underline');
    expect(alone.text).toContain('.sm\\:block');
    expect(alone.text).not.toContain('.gap-2');
    await fetched(localAddresses.panel(outbox, 0));
    const both = await fetched(localAddresses.stylesheet(1));
    expect(both.text).toContain('.hidden');
    expect(both.text).toContain('.gap-2');
  });
});
