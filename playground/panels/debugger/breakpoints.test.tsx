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
    expect(sentOf('breakpoint')).toEqual([
      { kind: 'breakpoint', module, line: 12, change: 'switch' },
      { kind: 'breakpoint', module, line: 18, change: 'toggle' },
    ]);
    expect(sentOf('breakpoints')).toEqual([{ kind: 'breakpoints', on: false }]);
    press('main.ista:12');
    expect(view.get().source).toMatchObject({ module, line: 12 });
  });
});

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
    const { sentOf } = paneled({ default: Source }, [...waiting, held], {
      answered: ({ kind }) => (kind === 'built' ? { result: { text: built } } : undefined),
    });
    await waitFor(() => expect(dots()).toEqual(['15:on', '21:idle']));
    press('Breakpoint on line 20');
    expect(sentOf('breakpoint')).toMatchObject([{ line: 17 }]);
  });

  it('draws each breakpoint by how it stands, and sets one or takes it away', async () => {
    const { sentOf, tell } = paneled({ default: Source }, [...waiting, held]);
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

it('says under the list where one may have been passed', () => {
  const { tell } = paneled({ default: Debugger }, [...waiting, held]);
  expect(text()).not.toContain('may have been passed');
  tell({ kind: 'hit', place: undefined, hits: 0, missed: true });
  expect(text()).toContain('a breakpoint may have been passed');
});

it('stands where a breakpoint stopped the run, saying so', () => {
  const { tell, view } = paneled({ default: Debugger }, waiting);
  tell({ kind: 'hit', place: { moment: 1 }, hits: 1, missed: false });
  expect(view.get().position).toMatchObject({ moment: 1 });
  expect(screen.getByRole('status').textContent).toBe('At a breakpoint');
  act(() => view.look({ run: 1, moment: 0 }));
  expect(screen.getByRole('status').textContent).not.toBe('At a breakpoint');
});
