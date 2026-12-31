/**
 * How the local page loads a panel (docs/arch/playground-plugins.md): its module from the
 * server, bundled there with React and the kit left to the page's, then the one stylesheet again,
 * which the server built over the page's and every bundled panel's classes.
 *
 * - **The module first, the stylesheet after:** the server learns a panel's classes as it bundles
 *   it, so a stylesheet asked for first lacks them.
 * - **The old stylesheet stays until the new one has loaded,** so nothing is drawn unstyled
 *   between the two; a new one that fails to load leaves the old in place and fails the load.
 * - **Only the one stylesheet is replaced,** told by its address: the page links others the
 *   server builds nothing of (the editor's), which a load must leave.
 * - Every load asks for a stylesheet of its own number: two panels at one attempt must not share
 *   an address the browser already holds.
 */

import { localAddresses } from '@istalang/ista/playground';
import type { LoadPanel, PanelModule } from '../kit/panel.ts';

/** What a load reaches of the page: its document, and its way to import a module by its address. */
export interface LoadSeams {
  readonly document: Document;
  readonly importModule: (address: string) => Promise<PanelModule<never>>;
}

/** The page's one stylesheet replaced by the one at `address`, once that one has loaded. */
function stylesheetSwapped(document: Document, address: string): Promise<void> {
  const next = document.createElement('link');
  next.rel = 'stylesheet';
  next.href = address;
  const { pathname } = new URL(address);
  // The one stylesheet alone, by its address whatever its attempt: any other the page links (the
  // editor's own) is no part of it, and stays.
  const old = [...document.head.querySelectorAll('link')].filter(
    (link) =>
      link.rel === next.rel &&
      new URL(link.getAttribute('href') ?? '', address).pathname === pathname,
  );
  return new Promise((resolve, reject) => {
    next.addEventListener('load', () => {
      for (const link of old) {
        link.remove();
      }
      resolve();
    });
    next.addEventListener('error', () => {
      next.remove();
      reject(new Error('The stylesheet with this panel could not be loaded.'));
    });
    document.head.append(next);
  });
}

/** The loader of the page at `base`, the address its server gave it. */
export function localLoadPanel(base: string, { document, importModule }: LoadSeams): LoadPanel {
  let loads = 0;
  return async (key, attempt) => {
    const module = await importModule(new URL(localAddresses.panel(key, attempt), base).href);
    loads += 1;
    await stylesheetSwapped(document, new URL(localAddresses.stylesheet(loads), base).href);
    return module;
  };
}
