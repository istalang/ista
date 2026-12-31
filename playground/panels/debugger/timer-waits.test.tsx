/**
 * @vitest-environment happy-dom
 *
 * The debugger's row of a wait on a timer the clock reached: held where nothing passes now, and
 * due and no more where nothing tells it was held.
 */

import { cleanup, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { dueHeld } from '../testing/leave.test-kit.ts';
import { paneled } from '../testing/paneled.test-kit.ts';
import { Debugger } from './debugger.tsx';

afterEach(cleanup);

const due = /^timer.*Due$/u;
const rows = () => screen.getAllByRole('button').map(({ textContent }) => textContent);

it('says a timer the clock reached is due, and held only while the run is paused', () => {
  const { tell, view } = paneled({ default: Debugger }, dueHeld);
  expect(document.body.textContent).toContain('Due, held');
  const { run } = view.get();
  // Playing, it is about to go off: nothing holds it.
  tell({ kind: 'run', run: 1, life: 'live', build: 1, ...run, paused: false });
  expect(rows()).toContainEqual(expect.stringMatching(due));
  expect(document.body.textContent).not.toContain('Due, held');
});
