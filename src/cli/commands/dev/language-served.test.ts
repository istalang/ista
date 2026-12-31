/**
 * The language server of `ista dev`'s page (language-served.ts), asked as the page's editor asks
 * it: through the page's own link (playground/page/local/language-link.ts), over a started
 * playground, so the server's routes, the link and the server's projects are one test's.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { whenTestDone } from '../../../../test/teardowns.ts';
import { longTestTimeout } from '../../../../test/timeouts.ts';
import {
  type LanguageMessage,
  languageLink,
} from '../../../playground/page/local/language-link.ts';
import { main, prices, startedShop } from './shop.test-kit.ts';

/** How long a test waits for a message before it fails, in milliseconds. */
const patience = 20_000;

/** An editor's client on the language server of the page at `address`, its documents `texts`. */
function clientAt(address: string, texts: Map<string, string>) {
  const heard: LanguageMessage[] = [];
  const waiting: (() => void)[] = [];
  let cut = new AbortController();
  let names = 0;
  let isShown = true;
  let shownChanged: () => void = () => undefined;
  const link = languageLink(address, {
    fetch: (to, given = {}) =>
      fetch(to, {
        ...given,
        signal: AbortSignal.any([cut.signal, ...(given.signal ? [given.signal] : [])]),
      }),
    pause: () => new Promise((resolve) => setTimeout(resolve, 20)),
    named: () => {
      names += 1;
      return `page ${names}`;
    },
    textOf: (uri) => texts.get(uri),
    shown: {
      now: () => isShown,
      watch: (changed) => {
        shownChanged = changed;
        return () => undefined;
      },
    },
  });
  link.listen((message) => {
    heard.push(message);
    for (const wake of waiting.splice(0)) {
      wake();
    }
  });
  whenTestDone(() => link.close());
  /** The first message from `from` on that `fits`. */
  async function next(from: number, fits: (message: LanguageMessage) => boolean) {
    const until = Date.now() + patience;
    for (;;) {
      const found = heard.slice(from).find(fits);
      if (found !== undefined) {
        return found;
      }
      if (Date.now() > until) {
        throw new Error(`No such message came. Heard: ${JSON.stringify(heard.slice(from))}`);
      }
      // biome-ignore lint/performance/noAwaitInLoops: each message is waited for in its turn.
      await new Promise<void>((resolve) => {
        waiting.push(resolve);
        setTimeout(resolve, 100);
      });
    }
  }
  let asked = 0;
  const request = (method: string, params: unknown) => {
    asked += 1;
    const id = asked;
    const from = heard.length;
    link.send({ jsonrpc: '2.0', id, method, params });
    return next(from, (message) => message.id === id && message.method === undefined);
  };
  const notify = (method: string, params: unknown) => link.send({ jsonrpc: '2.0', method, params });
  /** The messages of the diagnostics next published for `uri`, from now on. */
  const diagnosed = async (uri: string, from = heard.length) => {
    const published = await next(
      from,
      ({ method, params }) =>
        method === 'textDocument/publishDiagnostics' && (params as { uri: string }).uri === uri,
    );
    const { diagnostics } = published.params as { diagnostics: { message: string }[] };
    return diagnostics.map(({ message }) => message);
  };
  const open = (uri: string, text: string) => {
    texts.set(uri, text);
    notify('textDocument/didOpen', {
      textDocument: { uri, languageId: 'ista', version: 1, text },
    });
  };
  let version = 1;
  const change = (uri: string, text: string) => {
    texts.set(uri, text);
    version += 1;
    notify('textDocument/didChange', {
      textDocument: { uri, version },
      contentChanges: [{ text }],
    });
  };
  return {
    heard,
    names: () => names,
    request,
    notify,
    diagnosed,
    open,
    change,
    /** Loses every connection it holds, as a network does. */
    lose: () => {
      cut.abort();
      cut = new AbortController();
    },
    show: (shown: boolean) => {
      isShown = shown;
      shownChanged();
    },
  };
}

/** A shop started, and its editor's client, initialized. */
async function editedShop() {
  const started = await startedShop();
  const client = clientAt(started.playground.address, new Map());
  const initialized = await client.request('initialize', {
    processId: process.pid,
    rootUri: pathToFileURL(started.shop).href,
    capabilities: {},
  });
  client.notify('initialized', {});
  const uriOf = (file: string) => pathToFileURL(join(started.shop, file)).href;
  return { ...started, client, initialized, uriOf };
}

const wrong = 'const price: Int = "two"\n';

describe("the language server of ista dev's page", () => {
  it('answers the editor, of the texts it has open over the disk’s', {
    timeout: longTestTimeout,
  }, async () => {
    const { client, initialized, uriOf } = await editedShop();
    expect(initialized.result).toMatchObject({ serverInfo: { name: 'ista' } });

    const from = client.heard.length;
    client.open(uriOf('prices.ista'), wrong);
    expect(await client.diagnosed(uriOf('prices.ista'), from)).not.toEqual([]);
    const mended = client.heard.length;
    client.change(uriOf('prices.ista'), prices);
    expect(await client.diagnosed(uriOf('prices.ista'), mended)).toEqual([]);
  });

  it('builds nothing of what is only typed: a build is of the disk', {
    timeout: longTestTimeout,
  }, async () => {
    const { client, page, shop, uriOf } = await editedShop();
    const from = client.heard.length;
    client.open(uriOf('prices.ista'), wrong);
    await client.diagnosed(uriOf('prices.ista'), from);
    await page.view.send({ kind: 'build' });
    expect(page.view.get().build).toMatchObject({ latest: 1, texts: 'built' });
    expect(readFileSync(join(shop, 'prices.ista'), 'utf8')).toBe(prices);
  });

  it('hears the disk change under a file that is not open', {
    timeout: longTestTimeout,
  }, async () => {
    const { client, shop, uriOf } = await editedShop();
    const opened = client.heard.length;
    client.open(uriOf('main.ista'), main);
    expect(await client.diagnosed(uriOf('main.ista'), opened)).toEqual([]);
    const from = client.heard.length;
    writeFileSync(join(shop, 'prices.ista'), 'const cost: Int = 2\n');
    const told = await client.diagnosed(uriOf('main.ista'), from);
    expect(told.join('\n')).toContain('price');
  });

  it('is not ended by a page: neither by `exit`, nor by a process it names', {
    timeout: longTestTimeout,
  }, async () => {
    const { client, uriOf } = await editedShop();
    client.notify('exit', undefined);
    const from = client.heard.length;
    client.open(uriOf('prices.ista'), wrong);
    expect(await client.diagnosed(uriOf('prices.ista'), from)).not.toEqual([]);
  });
});

describe('a connection lost', () => {
  it('is opened again and said what the editor has open, as it stands then', {
    timeout: longTestTimeout,
  }, async () => {
    const { client, uriOf } = await editedShop();
    const opened = client.heard.length;
    client.open(uriOf('prices.ista'), prices);
    expect(await client.diagnosed(uriOf('prices.ista'), opened)).toEqual([]);

    const from = client.heard.length;
    client.lose();
    // Typed while no server listens: no server is told, and the next is said the text as it stands.
    client.change(uriOf('prices.ista'), wrong);
    expect(await client.diagnosed(uriOf('prices.ista'), from)).not.toEqual([]);
    expect(client.names()).toBeGreaterThan(1);
    // The client was answered its one `initialize`, never the link's own.
    const answers = client.heard.filter(({ method, result }) => method === undefined && result);
    expect(answers).toHaveLength(1);

    const mended = client.heard.length;
    client.change(uriOf('prices.ista'), prices);
    expect(await client.diagnosed(uriOf('prices.ista'), mended)).toEqual([]);
  });

  it('answers what was asked of it, and what is asked while no server listens', {
    timeout: longTestTimeout,
  }, async () => {
    const { client, uriOf } = await editedShop();
    client.show(false);
    const asked = await client.request('textDocument/hover', {
      textDocument: { uri: uriOf('prices.ista') },
      position: { line: 0, character: 7 },
    });
    expect(asked.error).toMatchObject({ code: -32_801 });

    const from = client.heard.length;
    client.open(uriOf('prices.ista'), wrong);
    client.show(true);
    expect(await client.diagnosed(uriOf('prices.ista'), from)).not.toEqual([]);
  });
});
