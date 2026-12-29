/**
 * `ista dev`'s server (docs/work/playground/design.md §3, §8): a session's page, its events down
 * and its commands up, the panels' modules and the one stylesheet, on this machine alone. The
 * addresses and what crosses them are the package's (playground/page/local-addresses.ts), which
 * the page's transport reads too; who is answered is guard.ts's.
 *
 * - **Node's own server:** five routes and a folder of files need no framework, and the
 *   toolchain ships to every project that installs it.
 * - **The page's import map is written into the page as it is served,** from what its build told
 *   (page/page-outputs.ts), so the built page is one file whatever shares modules with it.
 * - **Nothing is kept by a browser** (`no-store`): a panel's module and the stylesheet are other
 *   texts at one address, and the token is in every address (`no-referrer`).
 * - **No page of another site may read or frame an answer:** no CORS header is ever sent.
 */

import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { thrownMessage } from '../../../foundation/structures/thrown.ts';
import {
  eventLine,
  localAddresses,
  panelOfPath,
  type Sent,
  wrongSessionStatus,
} from '../../../playground/page/local-addresses.ts';
import { type PageOutputs, pageFiles } from '../../../playground/page/page-outputs.ts';
import type { Session } from '../../../playground/session/session.ts';
import { pathBelowToken, refusalOf } from './guard.ts';
import type { Panels } from './panels.ts';

/** What a server serves. */
export interface Served {
  readonly session: Session;
  readonly panels: Pick<Panels, 'module' | 'stylesheet'>;
  /** The folder of the built page, and what its build told of it. */
  readonly page: { readonly folder: string; readonly outputs: PageOutputs };
  readonly token: string;
}

/** A server listening. */
export interface Listening {
  /** The page's address, the token in it. */
  readonly address: string;
  readonly close: () => Promise<void>;
}

const thisMachine = '127.0.0.1';

const status = {
  ok: 200,
  badRequest: 400,
  unauthorized: 401,
  notFound: 404,
  notAllowed: 405,
  notJson: 415,
  failed: 500,
} as const;

const types = {
  text: 'text/plain; charset=utf-8',
  html: 'text/html; charset=utf-8',
  script: 'text/javascript; charset=utf-8',
  stylesheet: 'text/css; charset=utf-8',
  json: 'application/json',
  events: 'application/x-ndjson',
  bytes: 'application/octet-stream',
} as const;

/** What a file of the built page is served as, by its extension. */
const fileTypes: ReadonlyMap<string, string> = new Map([
  ['.html', types.html],
  ['.js', types.script],
  ['.css', types.stylesheet],
  ['.json', types.json],
  ['.svg', 'image/svg+xml'],
  ['.woff2', 'font/woff2'],
]);

/** The most a command's body may hold, in bytes: a panel's command carries a value, never a file. */
const commandLimit = 8_388_608;

const firstScript = /<script/u;

/** `page`, the built page's HTML, with the import map `imports` before its first script. */
function withImportMap(page: string, imports: PageOutputs['imports']): string {
  // `<` written as an escape, so no module's address ends the script it is written in.
  const map = JSON.stringify({ imports }).replaceAll('<', '\\u003c');
  return page.replace(firstScript, `<script type="importmap">${map}</script>\n    <script`);
}

/** What is answered: a body and what it is served as. */
interface Body {
  readonly type: string;
  readonly body: string | Buffer;
}

function answer(response: ServerResponse, code: number, { type, body }: Body): void {
  response.writeHead(code, { 'content-type': type }).end(body);
}

const said = (body: string): Body => ({ type: types.text, body });

/** The body of `request` as text; undefined for one longer than a command may be. */
async function bodyOf(request: IncomingMessage): Promise<string | undefined> {
  const chunks: Buffer[] = [];
  let length = 0;
  for await (const chunk of request) {
    length += (chunk as Buffer).length;
    if (length > commandLimit) {
      return undefined;
    }
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks).toString('utf8');
}

/** What was posted as a command: a session and a command of some kind; undefined for anything else. */
function sentOf(body: string): Sent | undefined {
  let sent: unknown;
  try {
    sent = JSON.parse(body);
  } catch {
    return undefined;
  }
  const { session, command } = (sent ?? {}) as { session?: unknown; command?: unknown };
  const kind = (command as { kind?: unknown } | null | undefined)?.kind;
  return typeof session === 'string' && typeof kind === 'string' ? (sent as Sent) : undefined;
}

/** The events of `session` after `after`, each a line, for as long as the request is open. */
function streamEvents(session: Session, after: string | undefined, response: ServerResponse) {
  response.writeHead(status.ok, { 'content-type': types.events });
  response.flushHeaders();
  const stop = session.listen(after, (event) => response.write(eventLine(event)));
  response.on('close', stop);
}

async function takeCommand(session: Session, request: IncomingMessage, response: ServerResponse) {
  if (request.headers['content-type']?.startsWith(types.json) !== true) {
    answer(response, status.notJson, said('A command is posted as JSON.'));
    return;
  }
  const body = await bodyOf(request);
  const sent = body === undefined ? undefined : sentOf(body);
  if (sent === undefined) {
    answer(response, status.badRequest, said('A command names its session and its kind.'));
    return;
  }
  const answered = await session.send(sent.session, sent.command);
  const code = answered.kind === 'wrongSession' ? wrongSessionStatus : status.ok;
  answer(response, code, { type: types.json, body: JSON.stringify(answered) });
}

/** The text `path` encodes; undefined where it encodes none. */
function decoded(path: string): string | undefined {
  try {
    return decodeURIComponent(path);
  } catch {
    return undefined;
  }
}

/** The file of the built page at `path`, the page itself with its import map; undefined for none. */
function pageFile({ folder, outputs }: Served['page'], path: string): Body | undefined {
  const named = decoded(path);
  if (named === undefined) {
    return undefined;
  }
  const file = normalize(join(folder, named === '' ? pageFiles.page : named));
  // Only what is below the page's folder: a path may hold `..`.
  if (!(file.startsWith(folder + sep) && existsSync(file) && statSync(file).isFile())) {
    return undefined;
  }
  return file === join(folder, pageFiles.page)
    ? { type: types.html, body: withImportMap(readFileSync(file, 'utf8'), outputs.imports) }
    : { type: fileTypes.get(extname(file)) ?? types.bytes, body: readFileSync(file) };
}

/** What is read at `path`, a path below the token; undefined where nothing is. */
async function readAt({ panels, page }: Served, path: string): Promise<Body | undefined> {
  if (path === pageFiles.stylesheet) {
    return { type: types.stylesheet, body: await panels.stylesheet() };
  }
  const panel = panelOfPath(path);
  const module = panel === undefined ? undefined : await panels.module(panel);
  return module === undefined ? pageFile(page, path) : { type: types.script, body: module };
}

/** Answers `request` for what is at `path`, a path below the token. */
async function route(
  served: Served,
  path: string,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  const isCommand = path === localAddresses.commands;
  if (request.method !== (isCommand ? 'POST' : 'GET')) {
    answer(response, status.notAllowed, said('A command is posted, and nothing else is.'));
  } else if (isCommand) {
    await takeCommand(served.session, request, response);
  } else if (path === localAddresses.events(undefined)) {
    const after = new URL(request.url ?? '', 'http://x').searchParams.get('after') ?? undefined;
    streamEvents(served.session, after, response);
  } else {
    const read = await readAt(served, path);
    const [code, body] = read
      ? [status.ok, read]
      : [status.notFound, said('Nothing is at this address.')];
    answer(response, code, body);
  }
}

function handler(served: Served, host: () => string) {
  return (request: IncomingMessage, response: ServerResponse): void => {
    response
      .setHeader('cache-control', 'no-store')
      .setHeader('referrer-policy', 'no-referrer')
      .setHeader('x-content-type-options', 'nosniff')
      .setHeader('cross-origin-resource-policy', 'same-origin')
      .setHeader('content-security-policy', "frame-ancestors 'none'");
    const url = request.url ?? '';
    const asked = { url, headers: request.headers };
    const refusal = refusalOf(asked, { host: host(), token: served.token });
    const path = pathBelowToken(url, served.token);
    if (refusal !== undefined || path === undefined) {
      answer(response, refusal?.status ?? status.unauthorized, said(refusal?.why ?? ''));
      return;
    }
    route(served, path, request, response).catch((error: unknown) => {
      if (response.headersSent) {
        response.destroy();
      } else {
        answer(response, status.failed, said(thrownMessage(error)));
      }
    });
  };
}

/** Why a server didn't come to listen at `port`, in words for whoever started it. */
function listenProblem(error: NodeJS.ErrnoException, port: number): Error {
  return error.code === 'EADDRINUSE'
    ? new Error(
        `port ${port} is in use: another ista dev may be running. Pass --port to use another.`,
      )
    : error;
}

/** A server of `served` listening on this machine at `port`, any free one for 0. */
export function playgroundServer(served: Served, port: number): Promise<Listening> {
  let host = '';
  const server: Server = createServer(handler(served, () => host));
  return new Promise((resolve, reject) => {
    server.once('error', (error: NodeJS.ErrnoException) => reject(listenProblem(error, port)));
    server.listen(port, thisMachine, () => {
      const at = server.address();
      host = `${thisMachine}:${typeof at === 'object' && at !== null ? at.port : port}`;
      resolve({
        address: `http://${host}/${served.token}/`,
        close: () =>
          new Promise((closed) => {
            server.close(() => closed());
            // The open streams of events would keep it from ever closing.
            server.closeAllConnections();
          }),
      });
    });
  });
}
