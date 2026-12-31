/**
 * The local page's entry: mounts it where `index.html` gives it a place, over the server at the
 * page's own address (every address of the server is relative to it). Apart from the page
 * itself, so a test renders the page without a document that mounts it too.
 */

import { httpTransport, viewOf } from '@istalang/ista/playground';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import type { PanelModule } from './kit/panel.ts';
import { localLoadPanel } from './local/load-panel.ts';
import { LocalPage } from './local/local-page.tsx';
import './page.css';

const place = document.querySelector('#page');
if (place === null) {
  throw new Error('index.html has no #page to mount the page in');
}
const base = new URL('.', location.href).href;
/** The version of a server the page loaded itself again for, so it does so once for each. */
const reloaded = 'ista-playground:reloaded';
const transport = httpTransport(base, {
  fetch: (address, request) => fetch(address, request),
  pause: (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
  shown: {
    now: () => !document.hidden,
    watch: (changed) => {
      document.addEventListener('visibilitychange', changed);
      return () => document.removeEventListener('visibilitychange', changed);
    },
  },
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
createRoot(place).render(
  <StrictMode>
    <LocalPage loadPanel={loadPanel} view={viewOf(transport)} />
  </StrictMode>,
);
