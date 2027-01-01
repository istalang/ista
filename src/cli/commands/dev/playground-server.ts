/**
 * `ista dev`'s server (docs/arch/playground.md): a session's page, its events down and its commands
 * up, its editor's language server both ways, the panels' modules and the one stylesheet, on this
 * machine alone. The addresses and what crosses them are the package's
 * (playground/page/local/local-addresses.ts), which the page's transport reads too; who is answered
 * is admission/guard.ts's.
 *
 * - **Node's own server:** seven routes and a folder of files need no framework, and the
 *   toolchain ships to every project that installs it.
 * - **The page's import map is written into the page as it is served,** from what its build told
 *   (page/page-outputs.ts), so the built page is one file whatever shares modules with it.
 * - **Nothing is kept by a browser** (`no-store`): a panel's module and the stylesheet are other
 *   texts at one address, and the token is in every address (`no-referrer`).
 * - **No page of another site may read or frame an answer:** no CORS header is ever sent.
 */

import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { thrownMessage } from '../../../foundation/structures/thrown.ts';
import type { LanguageOpened } from '../../../playground/page/local/language-link.ts';
import {
  eventLine,
  languageOfPath,
  lineOf,
  localAddresses,
  panelOfPath,
  type Sent,
  wrongSessionStatus,
} from '../../../playground/page/local/local-addresses.ts';
import { type PageOutputs, pageFiles } from '../../../playground/page/page-outputs.ts';
import type { Session } from '../../../playground/session/session.ts';
import { type Admitted, admitted } from './admission/guard.ts';
import { isAtOrIn } from './folder-paths.ts';
import type { LanguageServed } from './language-served.ts';
import type { Panels } from './panels.ts';

/** What a server serves. */
export interface Served {
  readonly session: Session;
  /** The language servers of its pages' editors. */
  readonly language: Pick<LanguageServed, 'open' | 'take'>;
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
  tooLarge: 413,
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

/**
 * The most a posted body may hold, in bytes: a command's value, a saved file's text, an editor's
 * documents as they are opened.
 */
const postedLimit = 8_388_608;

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

/** The body of `request` as text; undefined for one longer than a posted body may be. */
async function bodyOf(request: IncomingMessage): Promise<string | undefined> {
  const chunks: Buffer[] = [];
  let length = 0;
  for await (const chunk of request) {
    length += (chunk as Buffer).length;
    if (length > postedLimit) {
      return undefined;
    }
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks).toString('utf8');
}

/** What a post holds, or the refusal it is answered with. */
type Posted = { readonly value: unknown } | { readonly refused: number; readonly why: string };

/** The JSON value `request` posts, the one way every post is read: said to be JSON, no longer than `postedLimit`, and read as it. */
async function postedJson(request: IncomingMessage): Promise<Posted> {
  if (request.headers['content-type']?.startsWith(types.json) !== true) {
    return { refused: status.notJson, why: 'What is posted is JSON, and says so.' };
  }
  const body = await bodyOf(request);
  if (body === undefined) {
    return {
      refused: status.tooLarge,
      why: `No more than ${postedLimit} bytes are posted at once.`,
    };
  }
  try {
    return { value: JSON.parse(body) };
  } catch {
    return { refused: status.badRequest, why: 'What was posted does not read as JSON.' };
  }
}

/** What was posted as a command: a session and a command of some kind; undefined for anything else. */
function sentOf(sent: unknown): Sent | undefined {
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
  const posted = await postedJson(request);
  if ('refused' in posted) {
    answer(response, posted.refused, said(posted.why));
    return;
  }
  const sent = sentOf(posted.value);
  if (sent === undefined) {
    answer(response, status.badRequest, said('A command names its session and its kind.'));
    return;
  }
  const answered = await session.send(sent.session, sent.command);
  const code = answered.kind === 'wrongSession' ? wrongSessionStatus : status.ok;
  answer(response, code, { type: types.json, body: JSON.stringify(answered) });
}

/** The messages of the language server's connection `id`, each a line, while the request is open. */
function streamLanguage(language: Served['language'], id: string, response: ServerResponse) {
  response.writeHead(status.ok, { 'content-type': types.events });
  response.flushHeaders();
  const opened: LanguageOpened = { opened: id };
  response.write(lineOf(opened));
  response.on(
    'close',
    language.open(id, (message) => response.write(lineOf(message))),
  );
}

/** Gives the language server's connection `id` the messages posted for it. */
async function takeLanguage(
  language: Served['language'],
  id: string,
  request: IncomingMessage,
  response: ServerResponse,
) {
  const posted = await postedJson(request);
  if ('refused' in posted) {
    answer(response, posted.refused, said(posted.why));
  } else if (!Array.isArray(posted.value)) {
    answer(response, status.badRequest, said('A language server is posted an array of messages.'));
  } else if (language.take(id, posted.value)) {
    answer(response, status.ok, said(''));
  } else {
    answer(response, status.notFound, said('No such connection is open.'));
  }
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
  if (!(isAtOrIn(file, folder) && existsSync(file) && statSync(file).isFile())) {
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

/** Answers `request`, admitted for what is at `path`. */
async function route(
  served: Served,
  { path, query }: Admitted,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  const isCommand = path === localAddresses.commands;
  const language = languageOfPath(path);
  const isPosted = request.method === 'POST';
  if (!(isPosted ? isCommand || language !== undefined : request.method === 'GET' && !isCommand)) {
    answer(
      response,
      status.notAllowed,
      said('Only a command and a language server\u2019s messages are posted; all else is read.'),
    );
  } else if (isCommand) {
    await takeCommand(served.session, request, response);
  } else if (language !== undefined) {
    await (isPosted
      ? takeLanguage(served.language, language, request, response)
      : streamLanguage(served.language, language, response));
  } else if (path === localAddresses.events(undefined)) {
    streamEvents(served.session, query.get('after') ?? undefined, response);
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
    const asked = { url: request.url ?? '', headers: request.headers };
    const to = admitted(asked, { host: host(), token: served.token });
    if ('status' in to) {
      answer(response, to.status, said(to.why));
      return;
    }
    route(served, to, request, response).catch((error: unknown) => {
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
