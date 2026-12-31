/**
 * The ORM's page: the shop in a playground (docs/arch/playground.md), on a database in the page, with
 * the library's Database panel. The same program and panel `ista dev playground` opens in shop/, there on a file.
 *
 * The panels are the library's own modules, each held at the address its host module lists it at (shop-example.ts).
 */

import './page.css';
import { Frame } from 'ista-playground/frame';
import { createPlayground } from 'ista-playground/web';
import { address, shop } from './shop-example.ts';

const place = document.querySelector('#playground');
if (place === null) {
  throw new Error('The page has no #playground to render in.');
}

createPlayground(place, {
  examples: [shop],
  frame: Frame,
  panels: {
    [address.panels.list]: () => import('../library/host/playground/databases-panel.tsx'),
    [address.panels.database]: () => import('../library/host/playground/database-panel.tsx'),
  },
  session: () => new Worker(new URL('./session.worker.ts', import.meta.url), { type: 'module' }),
});
