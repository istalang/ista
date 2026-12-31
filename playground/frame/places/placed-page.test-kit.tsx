/**
 * The frame with a plug-in's panel at every place (placed.html beside it), over a scripted
 * session: what only a browser's layout shows of them (places.nightly.test.ts). `?crowded` adds
 * two sections longer than the page under Files.
 */

import '../../page.css';
import { createRoot } from 'react-dom/client';
import { scripted } from '../../kit/scripted.test-kit.ts';
import { ready } from '../../panels/testing/leave.test-kit.ts';
import { editedSource } from '../code/edited-source.test-kit.ts';
import { Frame } from '../frame.tsx';
import { crowding, loadPlaced, placed } from './placed.test-kit.ts';

const place = document.querySelector('#page');
if (place === null) {
  throw new Error('The test page has no #page to render the frame in.');
}
const script = scripted();
const isCrowded = new URLSearchParams(location.search).has('crowded');
createRoot(place).render(
  <Frame
    loadPanel={loadPlaced}
    source={editedSource(['main.ista', 'prices.ista'])}
    view={script.view}
  />,
);
script.tell(...ready, placed, ...(isCrowded ? [crowding] : []));
