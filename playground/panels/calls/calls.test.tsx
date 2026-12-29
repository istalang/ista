/**
 * @vitest-environment happy-dom
 *
 * Calls over a scripted session: every call under the module that answers it, with what was
 * asked, what came back and who answered, in each state of the run.
 */

import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ended, held, ready, waiting } from '../testing/leave.test-kit.ts';
import { paneled } from '../testing/paneled.test-kit.ts';
import { Calls } from './calls.tsx';
import { callsReport } from './calls-made.ts';

afterEach(cleanup);

const panel = { default: Calls, report: callsReport };
const text = () => document.body.textContent ?? '';
const oneMore = /1 more calls? in other contexts/u;

describe('Calls', () => {
  it('has none before anything ran', () => {
    const { report } = paneled(panel, ready);
    expect(text()).toContain('No calls yet');
    expect(report()?.count).toBe(0);
  });

  it('groups the calls by the module that answers them, a package by its name', () => {
    const { report } = paneled(panel, waiting);
    expect(text().indexOf('acme-mail 1.2.0')).toBeGreaterThan(-1);
    expect(text().indexOf('/pkg/hr')).toBeGreaterThan(text().indexOf('acme-mail 1.2.0'));
    expect(text()).toContain('("ada@example.com", "Welcome")  →  none');
    expect(text()).toContain('Stand-in mail');
    expect(report()).toEqual({ count: 2, elsewhere: 0, attention: false });
  });

  it('counts under a start what its contexts called too, and under a context only its own', () => {
    const { report, view } = paneled(panel, waiting);
    view.select({ start: 'requestLeave#1' });
    expect(report()).toEqual({ count: 2, elsewhere: 0, attention: false });
    view.select({ context: 'welcome' });
    expect(report()).toEqual({ count: 1, elsewhere: 1, attention: false });
  });

  it('leads from a call nothing answers to where it is answered', () => {
    const { view } = paneled(panel, waiting);
    fireEvent.click(screen.getByRole('button', { name: 'Open in To answer' }));
    expect(view.get().opened).toEqual({ panel: 'answer', item: 1 });
  });

  it('says an answer is held while paused', () => {
    paneled(panel, held);
    expect(text()).toContain('Answered, held');
    expect(text()).toContain('→  Ok("ok")');
  });

  it.each([
    ['finished', 'You', '→  Err("too long")'],
    ['crashed', 'Crashed', '→  crashed: the office is closed'],
    ['panicked', 'Never answered', '(Leave{days: 3, reason: "rest"})'],
  ] as const)('after the run %s keeps each call as it ended', (how, who, outcome) => {
    paneled(panel, ended[how]);
    expect(text()).toContain(who);
    expect(text()).toContain(outcome);
    expect(screen.queryByRole('button', { name: 'Open in To answer' })).toBeNull();
  });

  it('goes to the line that made a call, and selects what made it', () => {
    const { view } = paneled(panel, waiting);
    fireEvent.click(screen.getByRole('button', { name: 'main.ista:17' }));
    expect(view.get().source).toMatchObject({ module: '/pkg/main', line: 17 });
    fireEvent.click(screen.getByRole('button', { name: 'welcome("ada@example.com") · welcome' }));
    expect(view.get().selection).toEqual({ context: 'welcome' });
  });
});

describe('Calls, by what is selected', () => {
  it('says how many calls the selection leaves out, and shows everything when asked', () => {
    const { view } = paneled(panel, waiting);
    expect(text()).not.toContain('in other contexts');
    act(() => view.select({ context: 'welcome' }));
    expect(text()).toMatch(oneMore);
    expect(text()).not.toContain('(Leave{days: 3, reason: "rest"})');
    fireEvent.click(screen.getByRole('button', { name: 'Show everything' }));
    expect(view.get().selection).toBeUndefined();
    expect(text()).toContain('(Leave{days: 3, reason: "rest"})');
  });
});
