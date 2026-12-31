/**
 * The local page's entry: mounts it where `index.html` gives it a place, over the server at the
 * page's own address (every address of the server is relative to it), once the server listed
 * the project's files: the editor is made over them. Apart from the page itself, so a test
 * renders the page without a document that mounts it too.
 */

import { httpTransport, languageLink, type StreamSeams, viewOf } from '@istalang/ista/playground';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import type { PanelModule } from '../kit/panel.ts';
import { localLoadPanel } from './load-panel.ts';
import { LocalPage } from './local-page.tsx';
import { documentText, localShell, projectListed } from './local-shell.ts';
import '../page.css';

const place = document.querySelector('#page');
if (place === null) {
  throw new Error('index.html has no #page to mount the page in');
}
const base = new URL('.', location.href).href;
/** The version of a server the page loaded itself again for, so it does so once for each. */
const reloaded = 'ista-playground:reloaded';
/** What a stream to the server is read with, the session's and the language server's alike. */
const stream: StreamSeams = {
  fetch: (address, request) => fetch(address, request),
  pause: (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
  shown: {
    now: () => !document.hidden,
    watch: (changed) => {
      document.addEventListener('visibilitychange', changed);
      return () => document.removeEventListener('visibilitychange', changed);
    },
  },
};
const transport = httpTransport(base, {
  ...stream,
  reload: (version) => {
    if (sessionStorage.getItem(reloaded) !== String(version)) {
      sessionStorage.setItem(reloaded, String(version));
      location.reload();
    }
  },
});
const loadPanel = localLoadPanel(base, {
  document,
  // A panel's address is known only as it is loaded: the server bundles it then.
  importModule: (address) => import(/* @vite-ignore */ address) as Promise<PanelModule<never>>,
});
const view = viewOf(transport);
const link = languageLink(base, {
  ...stream,
  named: () => crypto.randomUUID(),
  textOf: documentText,
});
const shell = localShell(view, await projectListed(view), link);
createRoot(place).render(
  <StrictMode>
    <LocalPage loadPanel={loadPanel} shell={shell} />
  </StrictMode>,
);
