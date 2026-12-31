/**
 * @vitest-environment happy-dom
 *
 * Breakpoints as the page shows them over a scripted session: the debugger's list, and what
 * each press asks of the session.
 */

import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ended, ready, waiting } from '../testing/leave.test-kit.ts';
import { held, module } from '../testing/leave-breakpoints.test-kit.ts';
import { paneled } from '../testing/paneled.test-kit.ts';
import { Debugger } from './debugger.tsx';

afterEach(cleanup);

const text = () => document.body.textContent ?? '';
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const allOfThem = /^At breakpoints/u;
/** The pace's switch, the last of Pause while no breakpoint is listed under it. */
const lastOfPause = /in the whole program$/u;

describe('the breakpoints listed', () => {
  it('are none until one is set, with no word of how', () => {
    paneled({ default: Debugger }, ready);
    expect(text()).toMatch(lastOfPause);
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

it('says under the list where one may have been passed', () => {
  const { tell } = paneled({ default: Debugger }, [...waiting, held]);
  expect(text()).not.toContain('may have been passed');
  tell({ kind: 'hit', place: undefined, hits: 0, missed: true, cutMove: undefined });
  expect(text()).toContain('a breakpoint may have been passed');
});

it('stands where a breakpoint stopped the run, saying so', () => {
  const { tell, view } = paneled({ default: Debugger }, waiting);
  tell({ kind: 'hit', place: { moment: 1 }, hits: 1, missed: false, cutMove: undefined });
  expect(view.get().position).toMatchObject({ moment: 1 });
  expect(screen.getByRole('status').textContent).toBe('At a breakpoint');
  act(() => view.look({ run: 1, moment: 0 }));
  expect(screen.getByRole('status').textContent).not.toBe('At a breakpoint');
});

describe('a run that ended since a breakpoint stopped it', () => {
  it.each([
    ['was stopped', ended.stopped, 'The program was stopped.'],
    ['finished', ended.finished, 'The program ran on to its end.'],
    ['crashed', ended.crashed, 'The program ran on until it failed.'],
  ] as const)('is said to have ended as it did, once it %s', (_how, events, words) => {
    const { tell, view } = paneled({ default: Debugger }, waiting);
    const place = { moment: 1 };
    act(() => {
      tell({ kind: 'hit', place, hits: 1, missed: false, cutMove: undefined });
      view.look({ run: view.get().run?.run ?? 0, ...place });
    });
    expect(text()).toContain('Nothing passes until you step or play.');
    act(() => {
      tell(...events.slice(waiting.length));
    });
    expect(text()).toContain('At a breakpoint');
    expect(text()).toContain(`${words} Play goes on to the next breakpoint it came to.`);
  });
});
