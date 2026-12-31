/**
 * `ista dev`'s server (playground-server.ts) with the page's own transport over it
 * (playground/page/local/http-transport.ts): a page reads and drives a session over HTTP exactly as
 * in its own process, goes on from its last event when its stream is lost, starts over for another
 * session at the same address, and holds no stream while hidden.
 */

import { describe, expect, it } from 'vitest';
import { whenTestDone } from '../../../../test/teardowns.ts';
import { localAddresses, panelKey } from '../../../playground/page/local/local-addresses.ts';
import type { Viewed } from '../../../playground/page/view.ts';
import { protocolVersion } from '../../../playground/protocol/agreed.ts';
import { int } from '../../../playground/session/record/statement-record.test-kit.ts';
import { sessionTest } from '../../../playground/session/session.test-kit.ts';
import { fixtureBuild } from '../../../playground/testing/fixture.test-kit.ts';
import { asked, builtPage, pageAt, pageOutputs, pageScript } from './dev.test-kit.ts';
import { Panels } from './panels.ts';
import { playgroundServer } from './playground-server.ts';

const token = 'the-token';

const fixtureHost = new URL('../../../playground/testing/fixture/host/', import.meta.url);

/** A server of a session holding the fixture's build, at `port`, with what drives the session. */
async function served(port = 0) {
  const tested = sessionTest(fixtureBuild(), {
    shell: { source: ({ file }) => ({ text: `text of ${file}`, spans: [] }) },
  });
  const panels = new Panels(pageOutputs, [pageScript]);
  panels.listed(panelKey('mail', 'outbox'), new URL('outbox-panel.ts', fixtureHost).href);
  const page = { folder: builtPage(), outputs: pageOutputs };
  // No test here asks of an editor's language server (language-served.test.ts).
  const language = { open: () => () => undefined, take: () => false };
  const server = await playgroundServer(
    { session: tested.session, language, panels, page, token },
    port,
  );
  whenTestDone(async () => {
    tested.close();
    await server.close();
  });
  return { ...tested, server, port: Number(new URL(server.address).port) };
}

const ownOf = ({ selection: _, opened: __, source: ___, ...rest }: Viewed) => rest;

describe("ista dev's server", () => {
  it('lets a page read and drive the session as one in its own process does', async () => {
    const { server, view, startMain, ended } = await served();
    const page = pageAt(server.address);
    await page.until('the build', ({ build }) => build?.taken !== undefined);
    await startMain();
    const local = await ended();
    const remote = await page.until('the run to end', ({ last }) => last === local.last);
    expect(ownOf(remote)).toEqual(ownOf(view.get()));
    expect(remote.starts.get('main')?.returned).toEqual(int(2));
    const main = remote.build?.taken?.main ?? '';
    // A command from the page: its answer comes back whole, a refusal with its reason.
    expect(await page.view.send({ kind: 'start', function: main, arguments: '[]' })).toEqual({
      kind: 'done',
      result: { ran: { start: 'main' } },
    });
    expect(await page.view.send({ kind: 'start', function: 'none', arguments: '[]' })).toEqual({
      kind: 'refused',
      why: "The program has no start keyed 'none'.",
    });
    expect(await page.view.send({ kind: 'source', file: 'main.ista' })).toEqual({
      kind: 'done',
      result: { text: 'text of main.ista', spans: [] },
    });
  });

  it('goes on from the last event a page heard when its stream is lost', async () => {
    const { server, startMain, ended, until } = await served();
    // The stand-in first, so the build is no last event of what the page is first told.
    await until('the stand-in', ({ standIns }) => standIns.has('mail'));
    const page = pageAt(server.address);
    await page.until('the build', ({ build }) => build?.taken !== undefined);
    // The last event heard when the stream is lost: the events that came with the build in one
    // read are heard by then, which a view taken as the build was told doesn't hold.
    const { last } = page.view.get();
    page.lose();
    await startMain();
    const local = await ended();
    const after = await page.until('the run to end', (viewed) => viewed.last === local.last);
    expect(page.hellos.map(({ resumed }) => resumed)).toEqual([false, true]);
    expect(page.streams().at(-1)?.address).toContain(
      localAddresses.events(last).replace('events', ''),
    );
    expect(ownOf(after)).toEqual(ownOf(local));
  });

  it('starts a page over for another session at the same address, and does nothing sent for the old one', async () => {
    const first = await served();
    const page = pageAt(first.server.address);
    await first.startMain();
    const ended = await first.ended();
    await page.until('the first run to end', ({ last }) => last === ended.last);
    await first.server.close();
    const second = await served(first.port);
    expect(second.server.address).toBe(first.server.address);
    const over = await page.until(
      'the next session',
      ({ session }) => session === second.session.id,
    );
    expect(page.hellos.at(-1)).toEqual({
      kind: 'hello',
      protocol: protocolVersion,
      session: second.session.id,
      resumed: false,
    });
    expect(over.starts.size).toBe(0);
    const stale = await fetch(new URL(localAddresses.commands, second.server.address), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ session: first.session.id, command: { kind: 'stop' } }),
    });
    expect(stale.status).toBe(409);
    expect(await stale.json()).toEqual({ kind: 'wrongSession' });
    // The page's next command is for the session it now hears.
    expect(await page.view.send({ kind: 'pause' })).toEqual({ kind: 'done' });
  });

  it('holds no stream for a hidden page, which asks from its last event when shown again', async () => {
    const { server, startMain, ended } = await served();
    let isShown = true;
    const watching = new Set<() => void>();
    const show = (next: boolean) => {
      isShown = next;
      for (const changed of [...watching]) {
        changed();
      }
    };
    const page = pageAt(server.address, {
      now: () => isShown,
      watch: (changed) => {
        watching.add(changed);
        return () => watching.delete(changed);
      },
    });
    await page.until('the build', ({ build }) => build?.taken !== undefined);
    show(false);
    const heard = page.view.get().last;
    expect(page.streams().at(-1)?.signal?.aborted).toBe(true);
    await startMain();
    const local = await ended();
    expect(page.streams()).toHaveLength(1);
    expect(page.view.get().last).toBe(heard);
    show(true);
    await page.until('the run to end', ({ last }) => last === local.last);
    expect(page.streams()).toHaveLength(2);
    expect(page.hellos.at(-1)?.resumed).toBe(true);
    // Closed while hidden, it watches the page no more.
    show(false);
    page.view.close();
    await new Promise((resolve) => setImmediate(resolve));
    expect(watching.size).toBe(0);
  });

  it('serves the page with its import map before its first script, and the files beside it alone', async () => {
    const { port } = await served();
    const page = await asked(port, `/${token}/`);
    expect(page.status).toBe(200);
    const map = '<script type="importmap">{"imports":{"react":"./react.js"}}</script>';
    expect(page.body.indexOf(map)).toBeGreaterThan(0);
    expect(page.body.indexOf(map)).toBeLessThan(page.body.indexOf('<script type="module"'));
    expect(page.headers).toMatchObject({
      'cache-control': 'no-store',
      'referrer-policy': 'no-referrer',
      'cross-origin-resource-policy': 'same-origin',
      'content-security-policy': "frame-ancestors 'none'",
    });
    expect(page.headers['access-control-allow-origin']).toBeUndefined();
    expect(await asked(port, `/${token}/page.js`)).toMatchObject({
      status: 200,
      body: pageScript,
    });
    const outside = [
      '../page.js',
      '%2e%2e/%2e%2e/etc/passwd',
      '%E0%A4%A',
      'none.js',
      'panels/mail/none.js',
    ];
    const answers = await Promise.all(outside.map((path) => asked(port, `/${token}/${path}`)));
    // A path that climbs out of the token's folder no longer bears the token.
    expect(answers.map(({ status }) => status)).toEqual([401, 401, 404, 404, 404]);
  });

  it("serves a panel's module, and after it the one stylesheet with its classes", async () => {
    const { port } = await served();
    const address = localAddresses.panel(panelKey('mail', 'outbox'), 1);
    const panel = await asked(port, `/${token}/${address}`);
    expect(panel.headers['content-type']).toContain('text/javascript');
    expect(panel.body).toContain('Leave the next to me');
    const sheet = await asked(port, `/${token}/${localAddresses.stylesheet(1)}`);
    expect(sheet.headers['content-type']).toContain('text/css');
    expect(sheet.body).toContain('.gap-2');
    expect(sheet.body).toContain('.hidden');
  });

  it('answers nobody without the token, at another name, or from another site', async () => {
    const { port } = await served();
    const own = `127.0.0.1:${port}`;
    expect((await asked(port, '/')).status).toBe(401);
    expect((await asked(port, '/events')).status).toBe(401);
    expect((await asked(port, `/${token}x/`)).status).toBe(401);
    expect((await asked(port, `/${token}/`, { host: 'evil.example' })).status).toBe(403);
    expect((await asked(port, `/${token}/`, { origin: 'http://evil.example' })).status).toBe(403);
    expect((await asked(port, `/${token}/`, { origin: `http://${own}` })).status).toBe(200);
    const posted = await fetch(`http://${own}/${token}/${localAddresses.commands}`, {
      method: 'POST',
      headers: { 'content-type': 'text/plain' },
      body: '{}',
    });
    expect(posted.status).toBe(415);
    // Every post is read the one way, a language server's messages too.
    const said = await fetch(`http://${own}/${token}/${localAddresses.language('one')}`, {
      method: 'POST',
      headers: { 'content-type': 'text/plain' },
      body: '[]',
    });
    expect(said.status).toBe(415);
    const unread = await fetch(`http://${own}/${token}/${localAddresses.language('one')}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '[',
    });
    expect(unread.status).toBe(400);
    const unnamed = await fetch(`http://${own}/${token}/${localAddresses.commands}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"command":{}}',
    });
    expect(unnamed.status).toBe(400);
  });

  it('refuses a command of no kind a session takes, with its reason', async () => {
    const { server, session } = await served();
    const posted = await fetch(new URL(localAddresses.commands, server.address), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ session: session.id, command: { kind: 'constructor' } }),
    });
    expect(posted.status).toBe(200);
    expect(await posted.json()).toEqual({
      kind: 'refused',
      why: "A playground takes no 'constructor'.",
    });
  });
});
