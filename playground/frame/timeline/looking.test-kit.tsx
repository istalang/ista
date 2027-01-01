/**
 * The frame over a run that waits, the debugger open beside the code, for the tests of where its
 * timeline looks and steps: the line moved, what the page shows of a place, and the controls by
 * the names they say.
 */

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect } from 'vitest';
import type { LoadPanel } from '../../kit/panel.ts';
import { scripted } from '../../kit/scripted.test-kit.ts';
import { waiting } from '../../panels/testing/leave.test-kit.ts';
import { diskSource } from '../code/edited-source.test-kit.ts';
import { Frame } from '../frame.tsx';
import { showSide } from '../framed.test-kit.tsx';

export const noPanel: LoadPanel = () => Promise.reject(new Error('none'));

/** The frame over a run that waits, whose session pauses and plays as it is asked to. */
export function looking(
  loadPanel: LoadPanel = noPanel,
  answered: Parameters<typeof scripted>[0] = () => undefined,
) {
  const script = scripted((command) => {
    const { run } = script.view.get();
    if (run !== undefined && (command.kind === 'pause' || command.kind === 'play')) {
      const paused = command.kind === 'pause';
      queueMicrotask(() => script.tell({ ...run, paused }));
    }
    return answered(command);
  });
  // As a first visit, then with the debugger beside the code: what a place shows is read off it.
  localStorage.clear();
  render(<Frame loadPanel={loadPanel} source={diskSource(script.view)} view={script.view} />);
  script.tell(...waiting);
  showSide('Debugger');
  return script;
}

export const play = /^Play/u;
export const stepOver = /^Step over: /u;
export const stepInto = /^Step into: /u;
export const stepOut = /^Step out: /u;
export const stepBack = /^Step back: /u;
export const stepBackInto = /^Step back into: /u;
export const toTheEnd = /^To the end: /u;
export const stepNames = [stepBackInto, stepBack, stepOver, stepInto, stepOut];
export const outboxTab = /^Outbox/u;
export const SELECT_MAIN = 'Whole of main';
export const startAwait = /^requestLeave 1: Awaiting approve, /u;
export const saveRow = /^1\s*Awaiting timer/u;
export const returnedMark = /^welcome.*: Returned, /u;
/**
 * How many moves back lead from the present, the start's stop, to a place: the context's stop, its
 * save with it, and the line it ran before.
 */
export const toStop = 1;
export const toLineBefore = toStop + 1;
/** The first line recorded: `welcome`'s, before its stop. */
export const FIRST = '2:1';
export const minutesOn = 5;
export const OF_CONTEXT = 'welcome("ada@example.com"), line ';
export const savedMark = /^welcome.*: Awaiting timer, saved/u;
/**
 * A button by its name: the timeline's own where it has one so named, since the Debugger's head
 * draws the run's buttons too.
 */
export const control = (name: string | RegExp): HTMLElement =>
  within(screen.getByRole('group', { name: 'Run control' })).queryByRole('button', { name }) ??
  screen.getByRole('button', { name });
export const press = (name: string | RegExp) => fireEvent.click(control(name));
export const timeline = () => screen.getByRole('region', { name: 'Timeline' }).textContent ?? '';
/** The timeline's one line of the pace, as its bar draws it whole. */
export const paceLine = () =>
  screen.getByRole('region', { name: 'Timeline' }).querySelector('span[title]')?.textContent ?? '';
export const marksOf = (mark: string) =>
  [...document.querySelectorAll(`[data-mark="${mark}"]`)].map((marked) =>
    marked.getAttribute('data-line'),
  );
/** Where the timeline's line stands: at the present, or at the position. */
export const line = () => document.querySelector('[data-line="present"], [data-line="position"]');
/** The place the line stands at, by its moment and step; undefined at the present. */
export const place = () => line()?.getAttribute('data-place') ?? undefined;
/** Whose place the line stands at and its line, as the line says itself. */
export const stoodSaid = () => slider().getAttribute('aria-valuetext') ?? '';
export const slider = () => screen.getByRole('slider', { name: 'Where you look in the run' });
/** Moves the line back `times` times, each once the move before it arrived. */
export async function movedBack(times: number) {
  for (let moved = 0; moved < times; moved += 1) {
    const before = place();
    fireEvent.keyDown(slider(), { key: 'ArrowLeft' });
    // biome-ignore lint/performance/noAwaitInLoops: a person moves one at a time.
    await waitFor(() => expect(place()).not.toBe(before));
  }
}
export const movedOn = () => fireEvent.keyDown(slider(), { key: 'ArrowRight' });

/** What the timeline draws as selected, by its track's name; undefined with nothing selected. */
export const lit = () =>
  document
    .querySelector('[aria-label="What ran"] button[aria-pressed="true"]')
    ?.getAttribute('aria-label') ?? undefined;
export const startLit = /^requestLeave 1, /u;
export const contextLit = /^welcome/u;
