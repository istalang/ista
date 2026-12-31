/**
 * @vitest-environment happy-dom
 *
 * The run's buttons drawn twice on one page (run-buttons.tsx): each press and each key does its
 * thing once, however many places draw them.
 */

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { scripted } from '../../../kit/scripted.test-kit.ts';
import { held } from '../../../panels/testing/leave.test-kit.ts';
import { Alone, Twice } from './run-buttons.test-kit.tsx';

afterEach(cleanup);

const over = /^Step over/u;

function twice() {
  const script = scripted();
  render(<Twice view={script.view} />);
  script.tell(...held);
  return script;
}

describe("the run's buttons, drawn in two places", () => {
  it('step once at a key, and once at a press of either', async () => {
    const script = twice();
    await waitFor(() => expect(screen.getAllByRole('button', { name: over })).toHaveLength(2));
    fireEvent.keyDown(document.body, { key: 'F10' });
    expect(script.sentOf('stepTo')).toHaveLength(1);
    const [, second] = screen.getAllByRole('button', { name: over });
    fireEvent.click(second as HTMLElement);
    expect(script.sentOf('stepTo')).toHaveLength(2);
  });

  it('ask the places of what ran once', async () => {
    const script = twice();
    await waitFor(() => expect(script.sentOf('places').length).toBeGreaterThan(0));
    const asked = script.sentOf('places').map((command) => JSON.stringify(command));
    expect(asked).toEqual([...new Set(asked)]);
  });

  it('draw alone, with no frame around them', () => {
    const script = scripted();
    render(<Alone view={script.view} />);
    script.tell(...held);
    fireEvent.click(screen.getByRole('button', { name: over }));
    expect(script.sentOf('stepTo')).toHaveLength(1);
  });
});
