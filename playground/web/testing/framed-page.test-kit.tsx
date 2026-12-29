/**
 * The web shell in the page's own frame (framed.html beside it), as the site's page holds it:
 * `createPlayground` with the tests' examples and `Frame`. The shell's own tests keep the stub
 * frame (stub-page.test-kit.tsx); this page is for what only the two together show.
 */

import '../../page.css';
import { Frame } from '../../frame/frame.tsx';
import { createPlayground } from '../create-playground.tsx';
import { stubExamples, stubPanels } from './stub-examples.test-kit.ts';

const place = document.querySelector('#page');
if (place === null) {
  throw new Error('The test page has no #page to render the playground in.');
}
createPlayground(place, {
  examples: stubExamples,
  panels: stubPanels,
  frame: Frame,
  session: () =>
    new Worker(new URL('./session.worker.test-kit.ts', import.meta.url), { type: 'module' }),
});
