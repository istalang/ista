/**
 * @vitest-environment happy-dom
 *
 * The timeline's steps as the page asks and shows them: what is asked of the session by a button
 * or a key, from where the context selected stands, and where the page stands by the answer.
 */

import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { waiting } from '../../../panels/testing/leave.test-kit.ts';
import { waitingInLibrary } from '../../../panels/testing/leave-library.test-kit.ts';
import {
  contextLit,
  line,
  lit,
  looking,
  marksOf,
  movedBack,
  nextContext,
  noPanel,
  place,
  press,
  startLit,
  stepInto,
  stepOut,
  stepOver,
  toStop,
  toTheEnd,
} from '../looking.test-kit.tsx';

afterEach(cleanup);

const intoLibraries = 'Step into libraries';

describe('the steps, as the session is asked', () => {
  it('ask the session from where the context selected stands, by button and by key', () => {
    const script = looking();
    act(() => script.view.select({ context: 'welcome' }));
    press(stepOver);
    fireEvent.keyDown(document.body, { key: 'F10' });
    fireEvent.keyDown(document.body, { key: 'F11' });
    fireEvent.keyDown(document.body, { key: 'F10', shiftKey: true });
    // Held down it steps once, and with another key it is somebody else's.
    fireEvent.keyDown(document.body, { key: 'F10', repeat: true });
    fireEvent.keyDown(document.body, { key: 'F10', ctrlKey: true });
    const asked = { of: { context: 'welcome' }, from: { moment: 3 }, libraries: false };
    expect(script.sentOf('stepTo')).toEqual(
      ['over', 'over', 'into', 'back'].map((way) => ({ kind: 'stepTo', way, ...asked })),
    );
  });

  it('stand at the place answered, its context selected', async () => {
    looking(noPanel, ({ kind }) =>
      kind === 'stepTo' ? { result: { place: { moment: 1 } } } : undefined,
    );
    press(stepOver);
    await waitFor(() => expect(place()).toBe('1'));
    expect(lit()).toMatch(contextLit);
  });

  it('come to no place where one stopped short: the present, its context selected, and why', async () => {
    const script = looking(noPanel, ({ kind }) =>
      kind === 'stepTo' ? { result: { place: { moment: 3 }, short: 'person' } } : undefined,
    );
    act(() => script.view.select({ context: 'welcome' }));
    press(stepOver);
    await waitFor(() => expect(document.body.textContent).toContain('The step stopped: '));
    expect(place()).toBeUndefined();
    expect(lit()).toMatch(contextLit);
  });

  it('name the context that goes next, from where the page looks, and go to it', async () => {
    const script = looking();
    await movedBack(toStop);
    const next = screen.getByRole('button', { name: nextContext });
    expect(next.textContent).toBe('requestLeave 1');
    fireEvent.click(next);
    expect(script.sentOf('stepTo')).toMatchObject([
      { way: 'context', of: { context: 'welcome' }, from: { moment: 2 } },
    ]);
  });
});

describe('the steps, by what they lead to', () => {
  it('go out only of a function that a line called', async () => {
    looking();
    await movedBack(toStop);
    // `welcome` was called by no line of the person's.
    await waitFor(() => expect(marksOf('replay')).toEqual(['18']));
    expect(screen.getByRole('button', { name: stepOut })).toHaveProperty('disabled', true);
  });

  it('go into a library’s lines where the tick says so, offered where one is linked', () => {
    const script = looking();
    expect(screen.queryByRole('button', { name: intoLibraries })).toBeNull();
    script.tell(...waitingInLibrary.slice(waiting.length));
    press(intoLibraries);
    press(stepInto);
    expect(script.sentOf('stepTo')).toMatchObject([{ way: 'into', libraries: true }]);
  });

  it('go to the end running nothing, whoever ran last selected', async () => {
    const script = looking();
    await movedBack(toStop);
    press(toTheEnd);
    expect(line()?.getAttribute('data-line')).toBe('present');
    expect(lit()).toMatch(startLit);
    expect(script.sentOf('stepTo')).toEqual([]);
    expect(script.sentOf('play')).toEqual([]);
    expect(screen.getByRole('button', { name: toTheEnd })).toHaveProperty('disabled', true);
  });
});
