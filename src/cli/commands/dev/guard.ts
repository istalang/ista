/**
 * Who `ista dev`'s server answers (docs/work/playground/design.md §8): requests to this machine's
 * own address, from its own page, bearing the project's token. A page of any site the person
 * visits can ask a server on 127.0.0.1, and the session runs the program's host modules, so each
 * request is checked, in this order:
 *
 * 1. **Whom it asks** (`Host`): exactly the address the server listens at. A name another site
 *    points at 127.0.0.1 (DNS rebinding) is refused, whatever else it carries.
 * 2. **Who asks** (`Origin`, `Sec-Fetch-Site`): the server's own page, or nobody, as an address
 *    typed or a link followed. A link from another page is let through for the page itself alone.
 * 3. **With what:** the token, first in the path. In the path, never a cookie: a browser sends a
 *    cookie of 127.0.0.1 to every other server on 127.0.0.1, whatever its port.
 *
 * A request refused learns nothing but that: the token is compared in constant time.
 */

import { timingSafeEqual } from 'node:crypto';

/** What of a request says who asks whom. */
export interface Asked {
  /** The request's path and query, as it was sent. */
  readonly url: string;
  readonly headers: Readonly<Record<string, string | readonly string[] | undefined>>;
}

/** The server a request has to be for: the host and port it listens at, and its token. */
export interface Guarded {
  readonly host: string;
  readonly token: string;
}

/** Why a request is refused, as its answer's status and words. */
export interface Refusal {
  readonly status: 401 | 403;
  readonly why: string;
}

const sameText = (first: string, second: string): boolean => {
  const [given, held] = [Buffer.from(first), Buffer.from(second)];
  return given.length === held.length && timingSafeEqual(given, held);
};

/** The path of `url` below `token`; undefined where it doesn't begin with the token. */
function pathBelowToken({ pathname }: URL, token: string): string | undefined {
  const [, given = '', ...rest] = pathname.split('/');
  return rest.length > 0 && sameText(given, token) ? rest.join('/') : undefined;
}

/** A request the server answers: what it asks for, below the token. */
export interface Admitted {
  /** The path below the token, as it was sent. */
  readonly path: string;
  readonly query: URLSearchParams;
}

/** `asked` as the server `guarded` answers it, or why it is refused: the one decision. */
export function admitted({ url, headers }: Asked, { host, token }: Guarded): Admitted | Refusal {
  if (headers.host !== host) {
    return { status: 403, why: 'This server answers at its own address alone.' };
  }
  const parsed = URL.parse(url, `http://${host}`);
  const path = parsed === null ? undefined : pathBelowToken(parsed, token);
  const { origin, 'sec-fetch-site': site, 'sec-fetch-mode': mode } = headers;
  const isOurs = site === undefined || site === 'same-origin' || site === 'none';
  // A link to the page from another one: let through for the page itself, which asks nothing yet.
  const isFollowed = path === '' && mode === 'navigate';
  if ((origin !== undefined && origin !== `http://${host}`) || !(isOurs || isFollowed)) {
    return { status: 403, why: 'This server answers its own page alone.' };
  }
  return parsed === null || path === undefined
    ? { status: 401, why: 'This address holds no token of this server.' }
    : { path, query: parsed.searchParams };
}
