/**
 * The web shell's test page (index.html beside it): `createPlayground` with the tests' examples
 * and the stub frame, as a page of the site calls it with its own.
 */

import '../../page.css';
import { createPlayground } from '../create-playground.tsx';
import { stubExamples, stubPanels } from './stub-examples.test-kit.ts';
import { StubFrame } from './stub-frame.test-kit.tsx';

const place = document.querySelector('#page');
if (place === null) {
  throw new Error('The test page has no #page to render the playground in.');
}
createPlayground(place, {
  examples: stubExamples,
  panels: stubPanels,
  frame: StubFrame,
  session: () =>
    new Worker(new URL('./session.worker.test-kit.ts', import.meta.url), { type: 'module' }),
});
