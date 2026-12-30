/**
 * The ORM's page: the shop in a playground (docs/work/done/playground/design.md §3), on a database in the page, with
 * the library's Database panel. The same program and panel `ista dev playground` opens in shop/, there on a file.
 *
 * The panel is the library's own module, held at the address its host module lists it at (shop-example.ts).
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
  panels: { [address.panel]: () => import('../library/host/playground/database-panel.tsx') },
  session: () => new Worker(new URL('./session.worker.ts', import.meta.url), { type: 'module' }),
});
