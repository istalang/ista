/**
 * @vitest-environment happy-dom
 *
 * The page as a component test sees it: rendered in a document of the test's own, by its roles.
 */

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { Page } from './page.tsx';

afterEach(cleanup);

it('names itself in its heading', () => {
  render(<Page />);
  expect(screen.getByRole('heading').textContent).toBe('Ista playground');
});
