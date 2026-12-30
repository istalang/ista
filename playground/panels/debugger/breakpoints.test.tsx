/**
 * @vitest-environment happy-dom
 *
 * Breakpoints as the page shows them over a scripted session: the debugger's list and the margin
 * of the source, and what each press asks of the session.
 */

import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Source } from '../source/source.tsx';
import { ready, waiting } from '../testing/leave.test-kit.ts';
import { paneled } from '../testing/paneled.test-kit.ts';
import { Debugger } from './debugger.tsx';

afterEach(cleanup);

const module = '/pkg/main';
const text = () => document.body.textContent ?? '';
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const [twelfth, last] = [
  { module, line: 12, on: true },
  { module, line: 18, on: true },
];
const held = {
  kind: 'breakpoints',
  at: [
    { ...twelfth, stands: true },
    { ...last, stands: false },
  ],
  on: true,
} as const;
const allOfThem = /^At breakpoints/u;

describe('the breakpoints listed', () => {
  it('are none until one is set, which it says how to', () => {
    paneled({ default: Debugger }, ready);
    expect(text()).toContain('Press beside a line’s number');
    expect(screen.queryByRole('list', { name: 'Breakpoints' })).toBeNull();
  });

  it('each switch off, go to their line and go away, and all switch off at once', () => {
    const { sentOf, view } = paneled({ default: Debugger }, [...ready, held]);
    expect(text()).toContain('no statement here');
    press('Stop at main.ista:12');
    press('Remove the breakpoint at main.ista:18');
    press(allOfThem);
    const sent = sentOf('breakpoints').map(({ at, on }) => ({ at, on }));
    expect(sent).toEqual([
      { at: [{ ...twelfth, on: false }, last], on: true },
      { at: [twelfth], on: true },
      { at: [twelfth, last], on: false },
    ]);
    press('main.ista:12');
    expect(view.get().source).toMatchObject({ module, line: 12 });
  });
});

describe('the margin of a file read only', () => {
  const dots = () =>
    [...document.querySelectorAll('[data-dot]')].map(
      (dot) =>
        `${dot.closest('[data-line]')?.getAttribute('data-line')}:${dot.getAttribute('data-dot')}`,
    );

  it('draws each breakpoint by how it stands, and sets one or takes it away', async () => {
    const { sentOf, tell } = paneled({ default: Source }, [...waiting, held]);
    await waitFor(() => expect(dots()).toEqual(['12:on', '18:idle']));
    press('Breakpoint on line 20');
    press('Breakpoint on line 12');
    expect(sentOf('breakpoints').map(({ at }) => at)).toEqual([
      [twelfth, last, { module, line: 20, on: true }],
      [last],
    ]);
    tell({ ...held, on: false });
    expect(dots()).toEqual(['12:off', '18:off']);
  });
});

it('stands where a breakpoint stopped the run, saying so', () => {
  const { tell, view } = paneled({ default: Debugger }, waiting);
  tell({ kind: 'hit', place: { moment: 1 }, hits: 1 });
  expect(view.get().position).toMatchObject({ moment: 1 });
  expect(screen.getByRole('status').textContent).toBe('At a breakpoint');
  act(() => view.look({ run: 1, moment: 0 }));
  expect(screen.getByRole('status').textContent).not.toBe('At a breakpoint');
});
