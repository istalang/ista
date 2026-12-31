/**
 * @vitest-environment happy-dom
 *
 * A local load of a panel: its module from the server by its key and attempt, then the
 * stylesheet again, the old one staying until the new has loaded.
 */

import type { DetachedWindowAPI } from 'happy-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { PanelModule } from '../kit/panel.ts';
import { localLoadPanel } from './load-panel.ts';

const base = 'http://127.0.0.1:4100/token/';
const module: PanelModule<never> = { default: () => null };

/** Whether the document's stylesheets load: happy-dom fetches none, and says each loaded or failed at once. */
function stylesheetsLoad(load: boolean): void {
  const { settings } = Reflect.get(globalThis, 'happyDOM') as DetachedWindowAPI;
  settings.handleDisabledFileLoadingAsSuccess = load;
}

beforeEach(() => stylesheetsLoad(true));

afterEach(() => {
  document.head.innerHTML = '';
});

function loading(importModule = () => Promise.resolve(module)) {
  document.head.innerHTML = '<link rel="stylesheet" href="page.css">';
  const sheets = () =>
    [...document.head.querySelectorAll('link')].map((link) => link.getAttribute('href'));
  const imported: { readonly address: string; readonly sheets: readonly (string | null)[] }[] = [];
  const loadPanel = localLoadPanel(base, {
    document,
    importModule: (address) => {
      imported.push({ address, sheets: sheets() });
      return importModule();
    },
  });
  return { imported, loadPanel, sheets };
}

describe('a local load of a panel', () => {
  it('imports the module at its key and attempt, and only then swaps the stylesheet for a new one', async () => {
    const { imported, loadPanel, sheets } = loading();
    expect(await loadPanel('mail/outbox', 2)).toBe(module);
    expect(imported).toEqual([
      { address: `${base}panels/mail/outbox.js?attempt=2`, sheets: ['page.css'] },
    ]);
    expect(sheets()).toEqual([`${base}page.css?attempt=1`]);
  });

  it('leaves every other stylesheet of the page in place: the editor’s is no part of the one', async () => {
    const { loadPanel, sheets } = loading();
    document.head.insertAdjacentHTML('afterbegin', '<link rel="stylesheet" href="./editor.css">');
    await loadPanel('mail/outbox', 0);
    await loadPanel('mail/held', 0);
    expect(sheets()).toEqual(['./editor.css', `${base}page.css?attempt=2`]);
  });

  it('asks for a stylesheet of its own number at every load', async () => {
    const { loadPanel, sheets } = loading();
    await loadPanel('mail/outbox', 0);
    await loadPanel('mail/held', 0);
    expect(sheets()).toEqual([`${base}page.css?attempt=2`]);
  });

  it('fails with the module, the stylesheet untouched', async () => {
    const { loadPanel, sheets } = loading(() => Promise.reject(new Error('the bundle failed')));
    await expect(loadPanel('mail/outbox', 0)).rejects.toThrow('the bundle failed');
    expect(sheets()).toEqual(['page.css']);
  });

  it('keeps the old stylesheet when the new one fails to load, and fails the load', async () => {
    stylesheetsLoad(false);
    const { loadPanel, sheets } = loading();
    await expect(loadPanel('mail/outbox', 0)).rejects.toThrow('could not be loaded');
    expect(sheets()).toEqual(['page.css']);
  });
});
