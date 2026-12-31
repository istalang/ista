/**
 * What the tests of `ista dev` stand on: the playground's fixture project (playground/testing/
 * fixture/) as a project on disk, and a built page's folder with nothing in it but what a server
 * reads.
 *
 * - The fixture's files are copied where they lie in the toolchain's tree, beside the modules
 *   its panels import from it, so the copy is the fixture itself, its imports unchanged, in a
 *   folder a test may edit.
 * - A page is the package's own: the projection (playground/page/view.ts) over the transport a
 *   real page uses (playground/page/http-transport.ts), on Node's `fetch`. A test waits for what
 *   it expects to stand, never for time to pass.
 * - The built `ista dev` runs as a process of its own (`devProcess`), which only a test of the
 *   build may ask for (test/built-modules.test-kit.ts): its runner's thread loads the build.
 */

import { spawn } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { createServer, request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import process, { env } from 'node:process';
import { fileURLToPath } from 'node:url';
import { builtCli } from '../../../../test/built-modules.test-kit.ts';
import { tempProject } from '../../../../test/project.test-kit.ts';
import { whenTestDone } from '../../../../test/teardowns.ts';
import { httpTransport } from '../../../playground/page/http-transport.ts';
import { type PageOutputs, writtenPageOutputs } from '../../../playground/page/page-outputs.ts';
import { type Viewed, viewOf } from '../../../playground/page/view.ts';
import type { Hello, SessionEvent } from '../../../playground/protocol/page-events.ts';
import { manifestWith } from '../../../project/packages/packages.test-kit.ts';

const playground = fileURLToPath(new URL('../../../playground/', import.meta.url));

/**
 * The fixture's folder below the playground's, and the modules it imports beside it: what a
 * selection covers and the names of streams that reads, for its panels, and a `Result`'s sides,
 * for its host.
 */
const fixture = 'testing/fixture';
const imported = [
  'page/panels/scope.ts',
  'protocol/ran-by.ts',
  '../foundation/language/well-known/variants.ts',
];

const read = (path: string): string => readFileSync(join(playground, path), 'utf8');

/** A copy of the fixture project on disk, its mail host listed for its `main`; its folder. */
export function fixtureProject(): string {
  const hosts = readdirSync(join(playground, fixture, 'host')).map((name) => `host/${name}`);
  const copied = ['main.ista', ...hosts].map((file) => `${fixture}/${file}`);
  const root = tempProject({
    ...Object.fromEntries(
      [...copied, ...imported].map((path) => [join('playground', path), read(path)]),
    ),
    [`playground/${fixture}/package.ista`]: manifestWith(
      'example.com/acme/fixture',
      '1.0.0',
      '  programs:',
      '    "main": Program:',
      '      main: "/pkg/main"',
      '      hosts: ["/pkg/host/mail.ts"]',
    ),
  });
  return join(root, 'playground', fixture);
}

/** What a page that shares React with its panels tells of itself, with two classes of its own. */
export const pageOutputs: PageOutputs = {
  imports: { react: './react.js' },
  sharedExports: { react: ['createElement'] },
  styles: '@import "tailwindcss";',
};

/** The built page's one script, which uses two classes of its own. */
export const pageScript = 'export const shown = "hidden sm:block";\n';

/** A built page's folder: a page, its script and what it tells `ista dev`. */
export function builtPage(): string {
  return tempProject({
    'index.html':
      '<!doctype html>\n<html>\n  <head>\n    <script type="module" src="./page.js"></script>\n  </head>\n  <body class="underline"></body>\n</html>\n',
    'page.js': pageScript,
    ...writtenPageOutputs(pageOutputs),
  });
}

/** How long a test waits for what it expects before it fails, in milliseconds. */
const patience = 20_000;

/** A page's view of the server at `address`, with what its transport asked and a way to cut it. */
export function pageAt(
  address: string,
  shown?: { readonly now: () => boolean; readonly watch: (changed: () => void) => () => void },
) {
  const fetched: { readonly address: string; readonly signal: AbortSignal | undefined }[] = [];
  let cut = new AbortController();
  const hellos: Hello[] = [];
  const transport = httpTransport(address, {
    fetch: (to, given = {}) => {
      const signals = [cut.signal, ...(given.signal ? [given.signal] : [])];
      fetched.push({ address: to, signal: given.signal ?? undefined });
      return fetch(to, { ...given, signal: AbortSignal.any(signals) });
    },
    // A lost stream is asked for again at once where the server lives, after a moment where not.
    pause: () => new Promise((resolve) => setTimeout(resolve, 20)),
    ...(shown === undefined ? {} : { shown }),
  });
  const view = viewOf({
    ...transport,
    events: (after, heard, lost) =>
      transport.events(
        after,
        (event: Hello | SessionEvent) => {
          if (event.kind === 'hello') {
            hellos.push(event);
          }
          heard(event);
        },
        lost,
      ),
  });
  whenTestDone(() => view.close());
  const until = (what: string, stands: (viewed: Viewed) => boolean): Promise<Viewed> =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        stop();
        reject(new Error(`Waited for ${what}, which never stood.`));
      }, patience);
      const check = () => {
        if (stands(view.get())) {
          clearTimeout(timer);
          stop();
          resolve(view.get());
        }
      };
      const stop = view.subscribe(check);
      check();
    });
  return {
    view,
    until,
    hellos,
    /** The addresses of the streams of events it opened. */
    streams: () => fetched.filter(({ address: to }) => to.includes('/events')),
    /** Loses every connection it holds, as a network does. */
    lose: () => {
      cut.abort();
      cut = new AbortController();
    },
  };
}

/** What `path` of the server at `port` answers to a request bearing `headers`. */
export function asked(port: number, path: string, headers: Record<string, string> = {}) {
  return new Promise<{
    status: number | undefined;
    headers: Record<string, unknown>;
    body: string;
  }>((resolve, reject) => {
    const sent = request({ host: '127.0.0.1', port, path, headers }, (response) => {
      let body = '';
      response.on('data', (chunk) => {
        body += String(chunk);
      });
      response.on('end', () =>
        resolve({ status: response.statusCode, headers: response.headers, body }),
      );
    });
    sent.on('error', reject);
    sent.end();
  });
}

/** A port of this machine nothing listens at now. */
export function freePort(): Promise<number> {
  return new Promise((resolve) => {
    const probe = createServer();
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as AddressInfo;
      probe.close(() => resolve(port));
    });
  });
}

/**
 * The built `ista dev` started in `cwd` at `port`, as a process of its own whose user's folder
 * is `home`: its page's address once it printed it, and what stops it. It serves the package's
 * `main`, or the program `entry` names.
 */
export function devProcess(
  cwd: string,
  home: string,
  port: number,
  entry?: string,
): Promise<{ readonly address: string; readonly stop: () => Promise<void> }> {
  const named = entry === undefined ? [] : [entry];
  const child = spawn(process.execPath, [builtCli(), 'dev', ...named, '--port', String(port)], {
    cwd,
    // biome-ignore lint/style/useNamingConvention: the names a system gives a user's folder.
    env: { ...env, HOME: home, USERPROFILE: home },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const exited = new Promise<void>((resolve) => {
    child.once('exit', () => resolve());
  });
  const stop = async () => {
    child.kill('SIGKILL');
    await exited;
  };
  whenTestDone(stop);
  return new Promise((resolve, reject) => {
    let printed = '';
    let complained = '';
    child.stderr.on('data', (chunk) => {
      complained += String(chunk);
    });
    child.stdout.on('data', (chunk) => {
      printed += String(chunk);
      const [address, ...rest] = printed.split('\n');
      if (rest.length > 0 && address !== undefined) {
        resolve({ address, stop });
      }
    });
    child.once('exit', (code) => reject(new Error(`ista dev stopped, ${code}: ${complained}`)));
  });
}
