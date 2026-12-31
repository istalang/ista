/**
 * `ista dev` as a person runs it (dev.ts): the built executable, as a process of its own, on a
 * copy of the playground's fixture project, read and driven over HTTP by the page's own
 * projection and transport. A night's, since each test starts a process and its runner's thread.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempProject } from '../../../../test/project.test-kit.ts';
import { longTestTimeout } from '../../../../test/timeouts.ts';
import { localAddresses, panelKey } from '../../../playground/page/local/local-addresses.ts';
import { int } from '../../../playground/session/record/statement-record.test-kit.ts';
import { asked, devProcess, fixtureProject, freePort, pageAt } from './dev.test-kit.ts';

/** `ista dev` running on a copy of the fixture, its page, and a way to rewrite a file of it. */
async function running() {
  const cwd = fixtureProject();
  const home = tempProject();
  const port = await freePort();
  const dev = await devProcess(cwd, home, port);
  const page = pageAt(dev.address);
  const rewrite = (file: string, change: (text: string) => string) =>
    writeFileSync(join(cwd, file), change(readFileSync(join(cwd, file), 'utf8')));
  /** Starts `main` and waits for the run it began to end; the view then, undefined if refused. */
  const ranMain = async () => {
    const before = await page.until(
      'a build to run',
      (viewed) => viewed.build?.taken !== undefined,
    );
    const main = before.build?.taken?.main ?? '';
    const started = await page.view.send({ kind: 'start', function: main, arguments: '[]' });
    const isNext = ({ run }: typeof before) =>
      run?.run !== before.run?.run || before.run?.life !== 'ended';
    return started.kind === 'done'
      ? page.until('the run to end', (viewed) => isNext(viewed) && viewed.run?.life === 'ended')
      : undefined;
  };
  /** What the server answers at `address`, an address relative to the page's. */
  const fetched = async (address: string) => {
    const response = await fetch(new URL(address, dev.address));
    return { status: response.status, text: await response.text() };
  };
  return { cwd, home, port, dev, page, rewrite, ranMain, fetched };
}

const importsReact = /from\s*["']react["']/u;

const outbox = panelKey('mail', 'outbox');
const held = panelKey('mail', 'held');

describe('ista dev', { timeout: longTestTimeout }, () => {
  it("runs a project's main from its page, and the build of an edited file once it is asked for", async () => {
    const { page, rewrite, ranMain } = await running();
    const first = await ranMain();
    expect(first?.run?.end).toEqual({ how: 'finished' });
    expect(first?.starts.get('main')?.returned).toEqual(int(2));
    expect(first?.standIns.get('mail')?.state).toMatchObject({ sent: [{}, {}] });

    rewrite('main.ista', (text) => text.replace('id + sent()', 'id + sent() + 40'));
    const ahead = await page.until('the edit to be heard', ({ build }) => build?.texts === 'ahead');
    expect(ahead.build).toMatchObject({ taken: { number: 1 }, latest: 1, changed: ['main.ista'] });
    expect(await page.view.send({ kind: 'build' })).toEqual({ kind: 'done' });
    const built = await page.until('the build asked for', ({ build }) => build?.latest === 2);
    expect(built.build?.taken).toMatchObject({
      number: 2,
      files: [{ path: 'main.ista', module: '/pkg/main' }, { path: 'package.ista' }],
    });
    const second = await ranMain();
    expect(second?.run?.build).toBe(2);
    expect(second?.starts.get('main')?.returned).toEqual(int(42));
  });

  it('tells a program that stopped checking, keeps the last good build running, and reads a source with its spans', async () => {
    const { page, rewrite, ranMain } = await running();
    await page.until('the first build', ({ build }) => build?.taken !== undefined);
    rewrite('main.ista', (was) => was.replace('id + sent()', 'id + missing'));
    await page.until('the edit to be heard', ({ build }) => build?.texts === 'ahead');
    await page.view.send({ kind: 'build' });
    const failed = await page.until('the failed build', ({ build }) => build?.texts === 'failed');
    expect(failed.build?.diagnostics).toMatchObject([
      { severity: 'error', at: { path: 'main.ista' } },
    ]);
    expect((await ranMain())?.starts.get('main')?.returned).toEqual(int(2));

    const source = await page.view.send({ kind: 'source', file: 'main.ista' });
    if (source.kind !== 'done') {
      throw new Error(`The source was ${source.kind}.`);
    }
    const { text, spans } = source.result;
    expect(text).toContain('id + missing');
    const coloured = spans.map(({ start, end, token }) => `${token} ${text.slice(start, end)}`);
    expect(coloured).toContain('keyword struct');
    expect(coloured).toContain('string "Welcome"');
    expect(await page.view.send({ kind: 'source', file: '../main.ista' })).toMatchObject({
      kind: 'refused',
    });
  });

  it('goes on from the last event after a lost stream, and starts over at the same address once restarted', async () => {
    const { cwd, home, port, dev, page, ranMain } = await running();
    await page.until('the first build', ({ build }) => build?.taken !== undefined);
    page.lose();
    const ended = await ranMain();
    expect(page.hellos.map(({ resumed }) => resumed)).toEqual([false, true]);
    expect(ended?.starts.get('main')?.returned).toEqual(int(2));

    const session = ended?.session;
    await dev.stop();
    const again = await devProcess(cwd, home, port);
    expect(again.address).toBe(dev.address);
    const over = await page.until(
      'the restarted session',
      (viewed) => viewed.session !== session && viewed.build?.taken !== undefined,
    );
    expect(page.hellos.at(-1)).toMatchObject({ session: over.session, resumed: false });
    expect(over.starts.size).toBe(0);
    expect((await ranMain())?.starts.get('main')?.returned).toEqual(int(2));
  });

  it('answers nobody without its token or from another site', async () => {
    const { port, dev } = await running();
    const below = new URL(dev.address).pathname;
    expect((await asked(port, below)).status).toBe(200);
    expect((await asked(port, '/')).status).toBe(401);
    expect((await asked(port, `/${localAddresses.events(undefined)}`)).status).toBe(401);
    expect((await asked(port, `${below.slice(0, -2)}/`)).status).toBe(401);
    expect((await asked(port, below, { origin: 'http://evil.example' })).status).toBe(403);
    expect((await asked(port, below, { origin: `http://127.0.0.1:${port + 1}` })).status).toBe(403);
    expect((await asked(port, below, { host: 'evil.example' })).status).toBe(403);
    expect((await asked(port, `${below}events`, { 'sec-fetch-site': 'cross-site' })).status).toBe(
      403,
    );
  });

  it("serves the fixture's panels bundled and styled, and bundles an edited one again, it alone", async () => {
    const { page, rewrite, fetched } = await running();
    await page.until('the stand-in', ({ standIns }) => standIns.has('mail'));
    const first = await fetched(localAddresses.panel(outbox, 0));
    expect(first.status).toBe(200);
    expect(first.text).toContain('Leave the next to me');
    expect(first.text).toMatch(importsReact);
    const other = await fetched(localAddresses.panel(held, 0));
    expect(other.status).toBe(200);
    const sheet = await fetched(localAddresses.stylesheet(0));
    expect(sheet.text).toContain('.gap-2');
    expect(sheet.text).toContain('.underline');
    expect(page.view.get().panels.size).toBe(0);

    rewrite('host/outbox-panel.ts', (text) =>
      text.replace('Leave the next to me', 'Hold the next'),
    );
    const changed = await page.until(
      'the panel to be told changed',
      ({ panels }) => panels.size > 0,
    );
    expect([...changed.panels]).toEqual([[outbox, 1]]);
    const second = await fetched(localAddresses.panel(outbox, 1));
    expect(second.text).toContain('Hold the next');
    expect((await fetched(localAddresses.panel(held, 1))).text).toBe(other.text);
    expect((await fetched(localAddresses.panel(panelKey('mail', 'none'), 0))).status).toBe(404);
  });
});
