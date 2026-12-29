/**
 * The site's playground (src/pages/playground.astro): the web shell with the site's examples.
 * Its frame is a bare one of its own (bare-frame.tsx) until the page kit's is built (docs/work/playground/debts.md).
 */

import 'ista-playground/page.css';
import { createPlayground } from 'ista-playground/web';
import { BareFrame } from './bare-frame.tsx';
import { examples } from './examples.ts';

const place = document.querySelector('#playground');
if (place === null) {
  throw new Error('The playground page has no #playground to render in.');
}
createPlayground(place, {
  examples,
  frame: BareFrame,
  session: () => new Worker(new URL('./session.worker.ts', import.meta.url), { type: 'module' }),
});
