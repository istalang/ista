/**
 * Stand-ins for what `ista dev`'s phase adds to `@istalang/ista/playground`
 * (docs/work/playground/contracts.md §6): the transport over its server and the server's
 * addresses, by the names and shapes the package gives them. The two phases are built side by
 * side, so the page is written against these until both are merged; then this file goes, and its
 * three names are imported from the package.
 *
 * The transport here reaches no server: the page mounts over it and waits for a first build.
 */

import type { Transport } from '@istalang/ista/playground';

export interface HttpSeams {
  readonly fetch: (address: string, request?: RequestInit) => Promise<Response>;
  readonly pause: (milliseconds: number) => Promise<void>;
  readonly shown?: {
    readonly now: () => boolean;
    readonly watch: (changed: () => void) => () => void;
  };
}

export function httpTransport(_base: string, _seams: HttpSeams): Transport {
  return {
    send: () => Promise.reject(new Error('This page is not served by ista dev.')),
    events: () => undefined,
    close: () => undefined,
  };
}

export const panelKey = (standIn: string, panel: string): string =>
  `${encodeURIComponent(standIn)}/${encodeURIComponent(panel)}`;

export const localAddresses = {
  stylesheet: (attempt: number): string => `page.css?attempt=${attempt}`,
  panel: (key: string, attempt: number): string => `panels/${key}.js?attempt=${attempt}`,
} as const;
