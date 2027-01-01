/**
 * A page's way to the language server `ista dev` gives its editor (docs/arch/playground.md,
 * Editing): the client's messages posted, the server's read as a stream of lines
 * (local-addresses.ts, line-stream.ts), with no editor's library named here, so a test of the
 * server speaks through the page's own link.
 *
 * - **The server keeps nothing of a connection that ended,** and one ends whenever its stream
 *   does: the page hidden (a browser allows six connections to one server, line-stream.ts), the
 *   server restarted, the network cut. So the link says again what the client said once: its
 *   `initialize`, whose answer it keeps from the client, and each document open, with the text the
 *   page holds of it then. The client is never told: it has no way to begin again.
 * - **Sent at once, in order.** `send` takes a message as the client gives it, in the same turn:
 *   what it has open is read off its own notifications, so a change made while no server listens
 *   is in the text said again, and none is ever applied twice.
 * - **A request no server will answer is answered here,** as one whose content changed, which a
 *   client drops without a word: asked while none listens, or lost with its connection.
 * - **Posts follow one another,** each carrying all that was sent since the last, so the server
 *   takes them in the order they were sent. What is yet to post and whether a post is on its way
 *   are a connection's own: a post that outlives its connection, answered or lost, is nothing to
 *   the next one, which posts as if none had been.
 * - **A connection the link cut is one lost:** a post the server refused or never got ends it, and
 *   the next opens after the pause any lost stream waits (line-stream.ts), which grows for as long
 *   as connections end so.
 */

import { followed, reopeningBy, type StreamSeams, streamed } from './line-stream.ts';
import { localAddresses } from './local-addresses.ts';

/** A message of the protocol, read no further than what tells one from another. */
export interface LanguageMessage {
  readonly jsonrpc: '2.0';
  readonly id?: string | number | null;
  readonly method?: string;
  readonly params?: unknown;
  readonly result?: unknown;
  readonly error?: unknown;
}

/** What a link is given of the page it runs in. */
export interface LanguageLinkSeams extends StreamSeams {
  /** A name no other connection has. */
  readonly named: () => string;
  /** The text the page holds now of the document at `uri`; none where it holds none. */
  readonly textOf: (uri: string) => string | undefined;
}

/** A page's link to its language server. */
export interface LanguageLink {
  /** Sends what the client says, or answers it where no server will. */
  readonly send: (message: LanguageMessage) => void;
  /** Tells `heard` each message for the client; one listener, the client's. */
  readonly listen: (heard: (message: LanguageMessage) => void) => void;
  readonly close: () => void;
}

/** The first line of a connection's stream, the server's own: the connection is open. */
export interface LanguageOpened {
  readonly opened: string;
}

/** The protocol's code of a request whose answer no longer holds, which a client drops silently. */
const contentModified = -32_801;

const methods = {
  initialize: 'initialize',
  initialized: 'initialized',
  opened: 'textDocument/didOpen',
  changed: 'textDocument/didChange',
  closed: 'textDocument/didClose',
} as const;

/** The document a notification of one is about, as far as a link reads it. */
interface DocumentNamed {
  readonly textDocument: {
    readonly uri: string;
    readonly languageId?: string;
    readonly version?: number;
  };
}

/** What the client has open, read off what it says: each document's language and last version. */
function openDocuments() {
  const open = new Map<string, { readonly languageId: string; readonly version: number }>();
  return {
    /** Notes what `message` says of a document, if it says anything of one. */
    note: ({ method, params }: LanguageMessage): void => {
      const document = (params as Partial<DocumentNamed> | undefined)?.textDocument;
      if (document === undefined) {
        return;
      }
      const { uri, languageId, version = 0 } = document;
      if (method === methods.opened) {
        open.set(uri, { languageId: languageId ?? '', version });
      } else if (method === methods.changed) {
        const held = open.get(uri);
        if (held !== undefined) {
          open.set(uri, { ...held, version });
        }
      } else if (method === methods.closed) {
        open.delete(uri);
      }
    },
    /** Each document open said again, with the text `textOf` holds of it now. */
    saidAgain: (textOf: LanguageLinkSeams['textOf']): readonly LanguageMessage[] =>
      [...open].flatMap(([uri, { languageId, version }]) => {
        const text = textOf(uri);
        return text === undefined
          ? []
          : [
              {
                jsonrpc: '2.0' as const,
                method: methods.opened,
                params: { textDocument: { uri, languageId, version, text } },
              },
            ];
      }),
  };
}

/** Whether `message` is a request: it asks, and awaits an answer. */
const isRequest = ({ id, method }: LanguageMessage): boolean =>
  method !== undefined && id !== undefined && id !== null;

/** Whether `message` answers the request `id`. */
const answers = ({ id, method }: LanguageMessage, asked: LanguageMessage['id']): boolean =>
  method === undefined && asked !== undefined && id === asked;

/** A connection open: where it is posted to, and what ends it. */
interface Connection {
  readonly address: string;
  readonly cut: AbortController;
}

/**
 * What is posted to the connection `to`, one post after another, each of all that was said since
 * the last. A post the server took none of ends the connection: it holds another state than the
 * client's then, and is begun again.
 */
function postsInOrder(fetch: StreamSeams['fetch'], to: Connection) {
  let unposted: LanguageMessage[] = [];
  let isPosting = false;
  function post(): void {
    if (isPosting || unposted.length === 0 || to.cut.signal.aborted) {
      return;
    }
    const body = JSON.stringify(unposted);
    unposted = [];
    isPosting = true;
    fetch(to.address, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
      signal: to.cut.signal,
    })
      .then(({ ok }) => ok)
      .catch(() => false)
      .then((isTaken) => {
        isPosting = false;
        if (isTaken) {
          post();
        } else {
          to.cut.abort();
        }
      });
  }
  return (...messages: readonly LanguageMessage[]): void => {
    unposted.push(...messages);
    post();
  };
}

/**
 * How a link stands to a server: none listens; one does, and is being said again what the client
 * said; one does, and hears the client itself.
 */
type Standing = 'away' | 'again' | 'live';

/** The id the link's own `initialize` is sent with, which no client's has. */
const againId = 'ista-link-initialize';

/** What the client said and awaits, and what each server it is led to is said of it. */
class ClientSaid {
  readonly #textOf: LanguageLinkSeams['textOf'];
  readonly #fetch: StreamSeams['fetch'];
  /** Posts to the connection open; none while no server listens. */
  #say: ReturnType<typeof postsInOrder> | undefined;
  readonly #documents = openDocuments();
  /** The client's requests the server listening has yet to answer. */
  readonly #awaited = new Set<NonNullable<LanguageMessage['id']>>();
  /** The client's own `initialize`, and whether a server answered it to the client. */
  #initialize: LanguageMessage | undefined;
  #isInitialized = false;
  #standing: Standing = 'away';
  readonly #heard: (message: LanguageMessage) => void;

  /** What a client said, read with `seams`, each message for the client told `heard`. */
  constructor(
    { fetch, textOf }: Pick<LanguageLinkSeams, 'fetch' | 'textOf'>,
    heard: (message: LanguageMessage) => void,
  ) {
    this.#heard = heard;
    this.#textOf = textOf;
    this.#fetch = fetch;
  }

  #unanswered(id: LanguageMessage['id']): void {
    this.#heard({
      jsonrpc: '2.0',
      id: id ?? null,
      error: { code: contentModified, message: 'The language server is away.' },
    });
  }

  /** The client says `message`: posted where a server hears it, a request answered here where none does. */
  said(message: LanguageMessage): void {
    this.#documents.note(message);
    if (message.method === methods.initialize) {
      this.#initialize = message;
      this.#isInitialized = false;
    }
    // The client's `initialize` is never answered here: it is kept, and said to the next server.
    const isAsked = isRequest(message) && message.method !== methods.initialize;
    if (this.#standing === 'live') {
      if (isAsked && message.id !== undefined && message.id !== null) {
        this.#awaited.add(message.id);
      }
      this.#say?.(message);
    } else if (isAsked) {
      this.#unanswered(message.id);
    }
  }

  /** A server listens at `connection`: it is said the client's `initialize`, its own or again. */
  opened(connection: Connection): void {
    this.#say = postsInOrder(this.#fetch, connection);
    this.#standing = this.#initialize !== undefined && this.#isInitialized ? 'again' : 'live';
    if (this.#initialize !== undefined) {
      this.#say(
        this.#standing === 'again' ? { ...this.#initialize, id: againId } : this.#initialize,
      );
    }
  }

  /** The server listening says `message`. */
  told(message: LanguageMessage): void {
    if (answers(message, againId)) {
      this.#standing = 'live';
      this.#say?.(
        { jsonrpc: '2.0', method: methods.initialized, params: {} },
        ...this.#documents.saidAgain(this.#textOf),
      );
      return;
    }
    this.#isInitialized ||= answers(message, this.#initialize?.id);
    if (message.method === undefined && message.id !== undefined && message.id !== null) {
      this.#awaited.delete(message.id);
    }
    this.#heard(message);
  }

  /** The connection ended: nothing asked of it is answered by it. */
  away(): void {
    this.#standing = 'away';
    this.#say = undefined;
    for (const id of this.#awaited) {
      this.#unanswered(id);
    }
    this.#awaited.clear();
  }
}

/** A link to the language server of the page at `base`. */
export function languageLink(base: string, seams: LanguageLinkSeams): LanguageLink {
  const { pause, shown, named } = seams;
  const reopening = reopeningBy(pause);
  const closing = new AbortController();
  const closed = closing.signal;
  let heard: (message: LanguageMessage) => void = () => undefined;
  const client = new ClientSaid(seams, (message) => heard(message));

  /**
   * One connection, read to its end; whether it was lost: ended by neither the page hidden nor
   * the link closed, so by its server or by a post that server took none of.
   */
  async function connected(): Promise<boolean> {
    const address = new URL(localAddresses.language(named()), base).href;
    const cut = new AbortController();
    const ended = AbortSignal.any([closed, cut.signal]);
    let isOpened = false;
    const isEnded = await streamed<LanguageMessage | LanguageOpened>(
      seams,
      address,
      ended,
      (line) => {
        if ('opened' in line) {
          isOpened = true;
          client.opened({ address, cut });
        } else {
          client.told(line);
        }
        return !closed.aborted;
      },
    );
    client.away();
    const isCut = cut.signal.aborted && !closed.aborted;
    // A server that opened a connection and took what was posted to it was reached; one that
    // refuses a post each time is as good as away, and is asked less often.
    if (isOpened && !isCut) {
      reopening.reached();
    }
    return isEnded || isCut;
  }

  followed(shown, closed, reopening, connected).catch(() => undefined);
  return {
    send: (message) => client.said(message),
    listen: (listener) => {
      heard = listener;
    },
    close: () => closing.abort(),
  };
}
