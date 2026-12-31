/**
 * @vitest-environment happy-dom
 *
 * A tab of the main area whose panel is listed no more (main-panels.tsx): drawn still, so it is
 * closed by a person and never stands in front undrawn.
 */

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { openFiles, tabInFront } from '../code/open-files.ts';
import { mainPanels } from './main-panels.tsx';

afterEach(cleanup);

it('keeps the tab of a panel listed no more, named by its key, saying so in its place', () => {
  const open = openFiles('main.ista');
  open.showPanel('db/database', 'shop');
  const front = tabInFront(open.get());
  const { tab, drawn } = mainPanels([], open);
  render(
    <>
      <nav>{front?.kind === 'panel' ? tab(front, true) : null}</nav>
      <main>{front?.kind === 'panel' ? drawn(front) : null}</main>
    </>,
  );
  expect(document.body.textContent).toContain('This panel is not here any more.');
  fireEvent.click(screen.getByRole('button', { name: 'Close db/database' }));
  expect(open.get()).toMatchObject({ front: 'file:main.ista', tabs: [{ file: 'main.ista' }] });
});
