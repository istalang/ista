/**
 * The page in a real browser, for the tests that need one: layout, styles, workers, a page that
 * must not freeze. Each costs a browser, so they are a night's (`*.nightly.test.ts`).
 *
 * - **Served by Vite's dev server** from the workspace's sources, on a port the system picks: a
 *   night's tests run where nothing is built (vitest.config.ts), and several worktrees run theirs
 *   side by side. So the package a page imports by name is its sources too, as in every quick
 *   test (test/package-sources.ts), with the std's `.ista` texts loaded as the build loads them.
 * - **Playwright's Chromium,** headless. It is downloaded once per machine
 *   (`npx playwright install --only-shell chromium`); without it, opening fails saying so.
 * - One server and one browser per test file, a browser page per call, closed through
 *   test/teardowns.ts.
 * - **A page served by anything else** is opened in the same browser (`browserPage`): the page
 *   `ista dev` serves is the build's, at the server's own address.
 */

import { type Browser, chromium, type Page } from 'playwright';
import { createServer } from 'vite';
import { istaTextPlugin } from '../scripts/ista-text-plugin.ts';
import { packageSources } from '../test/package-sources.ts';
import { whenFileDone, whenTestDone } from '../test/teardowns.ts';
import { pageConfig } from './vite.config.ts';

let launched: Promise<Browser> | undefined;

/** This test file's browser, launched once. */
function browser(): Promise<Browser> {
  if (launched === undefined) {
    const launching = chromium.launch();
    launched = launching;
    whenFileDone(async () => {
      launched = undefined;
      await (await launching).close();
    });
  }
  return launched;
}

let served: Promise<string> | undefined;

/** The workspace's dev server, its address. */
async function serve(): Promise<string> {
  const shims = Object.entries(pageConfig.resolve?.alias ?? {}).map(([find, replacement]) => ({
    find,
    replacement: String(replacement),
  }));
  const server = await createServer({
    ...pageConfig,
    configFile: false,
    logLevel: 'silent',
    plugins: [...(pageConfig.plugins ?? []), istaTextPlugin()],
    resolve: { alias: [...packageSources(), ...shims] },
    // A worker of the page's is a module, as its build makes it, and imports the package too.
    worker: { format: 'es', plugins: () => [istaTextPlugin()] },
    server: { host: '127.0.0.1', port: 0 },
  });
  whenFileDone(() => server.close());
  await server.listen();
  const address = server.resolvedUrls?.local[0];
  if (address === undefined) {
    throw new Error("the playground's dev server has no address");
  }
  return address;
}

/** The page at `address`, whoever serves it, opened in a browser page of this test's own. */
export async function browserPage(address: string): Promise<Page> {
  const page = await (await browser()).newPage();
  whenTestDone(() => page.close());
  await page.goto(address);
  return page;
}

/**
 * A page of the playground's workspace, opened in a browser page of this test's own: the page
 * itself, or the one at `path` under the workspace.
 */
export async function openedPage(path = ''): Promise<Page> {
  if (served === undefined) {
    served = serve();
    whenFileDone(() => {
      served = undefined;
    });
  }
  return browserPage(new URL(path, await served).href);
}
