/**
 * @vitest-environment happy-dom
 *
 * The breakpoints in the margin of a file the page only reads, over a scripted session: each on
 * its line of the text shown, and what a press beside a line asks of the session.
 */

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { scripted } from '../../../kit/scripted.test-kit.ts';
import { waiting } from '../../../panels/testing/leave.test-kit.ts';
import { held, module } from '../../../panels/testing/leave-breakpoints.test-kit.ts';
import { Frame } from '../../frame.tsx';

afterEach(cleanup);

const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const noPanels = () => Promise.reject(new Error('no panel is listed'));

/** The frame over a run waiting, its breakpoints held; `answered` answers its commands. */
function reading(answered?: Parameters<typeof scripted>[0]) {
  const script = scripted(answered);
  render(<Frame loadPanel={noPanels} source={{ read: script.read }} view={script.view} />);
  script.tell(...waiting, held);
  return script;
}

const dots = () =>
  [...document.querySelectorAll('[data-dot]')].map(
    (dot) =>
      `${dot.closest('[data-line]')?.getAttribute('data-line')}:${dot.getAttribute('data-dot')}`,
  );

describe('the margin of a file read only', () => {
  it('is of the text shown, where the build its lines are of is older', async () => {
    // The file shown has lines 1 to 24; the newest build that works lacks the first three.
    const [, , , ...later] = Array.from({ length: 24 }, (_, at) => `line ${at + 1}`);
    const built = later.join('\n');
    const { sentOf } = reading(({ kind }) =>
      kind === 'built' ? { result: { text: built } } : undefined,
    );
    await waitFor(() => expect(dots()).toEqual(['15:on', '21:idle']));
    press('Breakpoint on line 20');
    expect(sentOf('breakpoint')).toMatchObject([{ line: 17 }]);
  });

  it('draws each breakpoint by how it stands, and sets one or takes it away', async () => {
    const { sentOf, tell } = reading();
    await waitFor(() => expect(dots()).toEqual(['12:on', '18:idle']));
    press('Breakpoint on line 20');
    press('Breakpoint on line 12');
    expect(sentOf('breakpoint')).toMatchObject([
      { module, line: 20, change: 'toggle' },
      { module, line: 12, change: 'toggle' },
    ]);
    // No build answered with the file here, so the text the line is of goes with it.
    expect(sentOf('breakpoint')[0]?.texts?.[module]).toContain('line 24');
    tell({ ...held, on: false });
    expect(dots()).toEqual(['12:off', '18:off']);
  });
});
