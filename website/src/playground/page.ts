/**
 * The site's playground (src/pages/playground.astro): the web shell with the site's examples.
 */

import 'ista-playground/page.css';
import { Frame } from 'ista-playground/frame';
import { createPlayground } from 'ista-playground/web';
import { examples } from './examples.ts';

const place = document.querySelector('#playground');
if (place === null) {
  throw new Error('The playground page has no #playground to render in.');
}
createPlayground(place, {
  examples,
  frame: Frame,
  session: () => new Worker(new URL('./session.worker.ts', import.meta.url), { type: 'module' }),
});
