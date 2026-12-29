/**
 * @vitest-environment happy-dom
 *
 * The local page over a session: the frame reading the project's files, with no editor.
 */

import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { scripted } from '../kit/scripted.test-kit.ts';
import { waiting } from '../panels/testing/leave.test-kit.ts';
import { LocalPage } from './local-page.tsx';

afterEach(cleanup);

it('is the frame without an editor, the files read through the session', async () => {
  const script = scripted();
  render(
    <LocalPage loadPanel={() => Promise.reject(new Error('none'))} transport={script.transport} />,
  );
  script.tell(...waiting);
  expect(screen.queryByRole('region', { name: 'Code' })).toBeNull();
  expect(document.querySelector('[data-ista-frame]')?.getAttribute('data-mode')).toBe('local');
  await waitFor(() =>
    expect(screen.getByRole('navigation', { name: 'Panels' }).textContent).toContain('Source'),
  );
});
