/**
 * @vitest-environment happy-dom
 *
 * Start over a scripted session: the program's functions, a form of each one's inputs, and what
 * it says while nothing can start.
 */

import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { builds, ended, ready, refused } from '../testing/leave.test-kit.ts';
import { keys } from '../testing/leave-interface.test-kit.ts';
import { paneled } from '../testing/paneled.test-kit.ts';
import { Start } from './start.tsx';

afterEach(cleanup);

const panel = { default: Start };
const text = () => document.body.textContent;
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

/** A fold's own words: its mark, the function's name, then its signature. */
const declared = /^.(?:main|requestLeave)\(/u;
const mainFold = /^.main\(/u;
/** The head of `main`'s section, by its name: the function, then its signature. */
const mainHead = (name: string) => name.startsWith('main');
const days = /^days/u;
const reason = /^reason/u;
const by = /^by/u;

describe('Start, by what the program declares', () => {
  it.each([
    ['the first build compiling', builds.compiling, 'Waiting for the first build'],
    ['no build that worked', builds.neverWorked, 'No build has worked yet'],
  ])('says there is none to start with %s', (_, build, words) => {
    paneled(panel, [build]);
    expect(text()).toContain(words);
  });

  it('lists main first, wherever the program declares it', () => {
    const { taken } = builds.ready;
    const starts = taken.interface.starts.toReversed();
    paneled(panel, [
      { ...builds.ready, taken: { ...taken, interface: { ...taken.interface, starts } } },
    ]);
    expect(starts[0]?.key).not.toBe(keys.main);
    const folds = screen.getAllByRole('button').map((button) => button.textContent ?? '');
    expect(folds.find((words) => declared.test(words))).toMatch(mainFold);
  });

  it('opens at first the first function that is not main, which the header runs', () => {
    paneled(panel, ready);
    expect(screen.queryByRole('button', { name: 'Start main' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Start requestLeave' })).toBeTruthy();
  });

  it('opens main where the program has no other function', () => {
    const { taken } = builds.ready;
    const starts = taken.interface.starts.filter(({ key }) => key === keys.main);
    paneled(panel, [
      { ...builds.ready, taken: { ...taken, interface: { ...taken.interface, starts } } },
      ...ready.slice(1),
    ]);
    expect(screen.getByRole('button', { name: 'Start main' })).toBeTruthy();
  });

  it('names a function as the interface names it, whatever its key spells', () => {
    const { taken } = builds.ready;
    const starts = taken.interface.starts.map((start) =>
      start.key === keys.requestLeave ? { ...start, name: 'Desk.request' } : start,
    );
    paneled(panel, [
      { ...builds.ready, taken: { ...taken, interface: { ...taken.interface, starts } } },
      ...ready.slice(1),
    ]);
    expect(screen.getByRole('button', { name: 'Start Desk.request' })).toBeTruthy();
    expect(text()).not.toContain('requestLeave');
  });
});

describe('Start, by what is started', () => {
  it('starts main, which takes no inputs', () => {
    const { sentOf } = paneled(panel, ready);
    fireEvent.click(screen.getByRole('button', { name: mainHead }));
    press('Start main');
    expect(sentOf('start')).toEqual([{ kind: 'start', function: keys.main, arguments: '[]' }]);
  });

  it('starts a function with the inputs typed, each of its type', () => {
    const { sentOf } = paneled(panel, ready);
    type(days, '3');
    type(reason, 'rest');
    type(by, 'omid');
    press('Start requestLeave');
    expect(sentOf('start')).toEqual([
      {
        kind: 'start',
        function: keys.requestLeave,
        arguments: '[{"days":3,"reason":"rest"},"omid"]',
      },
    ]);
  });

  it('starts nothing while an input is missing, and says which beside its field', () => {
    const { sent } = paneled(panel, ready);
    press('Start requestLeave');
    expect(sent).toEqual([]);
    expect(text()).toContain('An Int, like 3');
  });

  it('says nothing can start after a refused start', () => {
    paneled(panel, refused);
    expect(text()).toContain('Nothing can start until every stand-in has started.');
  });

  it('says the next start begins clean once the run is over', () => {
    paneled(panel, ended.finished);
    expect(text()).toContain('The next start begins clean.');
  });

  it('says a refusal beside what was started', async () => {
    paneled(panel, ready, { answered: () => ({ refused: 'main takes one argument' }) });
    fireEvent.click(screen.getByRole('button', { name: mainHead }));
    press('Start main');
    await expect.poll(text).toContain('main takes one argument');
  });
});
