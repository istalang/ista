/**
 * @vitest-environment happy-dom
 *
 * The timeline's steps as the page asks and shows them: what is asked of the session by a button
 * or a key, from where the context selected stands, and where the page stands by the answer.
 */

import { ownCodeShown, streamOf } from '@istalang/ista/playground';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  contextLit,
  control,
  line,
  lit,
  looking,
  marksOf,
  movedBack,
  nextContext,
  noPanel,
  place,
  press,
  savedMark,
  startLit,
  stepInto,
  stepOut,
  stepOver,
  toStop,
  toTheEnd,
} from '../../../frame/timeline/looking.test-kit.tsx';

afterEach(cleanup);

const playOn = /^Play: /u;
/** Longer than the page's asks take to follow one another over a script, in milliseconds. */
const settled = 100;
const shownOnTimeline = /^Show on the timeline/u;
const ownPath = /^\/pkg/u;

describe('a press of a step', () => {
  it.each([
    ['in the past', { moment: 2, step: 1 }],
    ['where its context stands', { moment: 3 }],
  ])('asks the session for each thing once, landing %s', async (_where, landed) => {
    const script = looking(noPanel, ({ kind }) =>
      kind === 'stepTo' ? { result: { place: landed } } : undefined,
    );
    act(() => script.view.select({ context: 'welcome' }));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, settled));
    });
    const before = script.sent.length;
    press(stepOver);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, settled));
    });
    const asked = script.sent.slice(before).map((command) => JSON.stringify(command));
    expect(asked.filter((each) => each.includes('stepTo'))).toHaveLength(1);
    expect(asked).toEqual([...new Set(asked)]);
    // At the present too, by its first drawing: one stack, however many show it.
    const first = script.sent.slice(0, before).filter(({ kind }) => kind === 'variables');
    expect(first).toHaveLength(1);
  });
});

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
    // It stood before the present, which a breakpoint on the way is after.
    const asked = {
      of: { context: 'welcome' },
      from: { moment: 3 },
      after: { moment: 4 },
      paths: ownCodeShown,
    };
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
    // Said of that step alone: it is gone as the page moves on.
    await movedBack(1);
    expect(document.body.textContent).not.toContain('The step stopped: ');
  });

  it('name the context that goes next, from where the page looks, and go to it', async () => {
    const script = looking();
    await movedBack(toStop);
    const next = screen.getByRole('button', { name: nextContext });
    expect(next.textContent).toBe('requestLeave 1');
    fireEvent.click(next);
    expect(script.sentOf('stepTo')).toMatchObject([
      { way: 'context', of: { context: 'welcome' }, from: { moment: 3 } },
    ]);
  });
});

describe('a step into a context it makes', () => {
  it('selects the context come into, which the session says is another than the one stepped', async () => {
    // A step into a call that made a context lands in that context's block (places-stepped.ts).
    const script = looking(noPanel, ({ kind }) =>
      kind === 'stepTo' ? { result: { place: { moment: 1 } } } : undefined,
    );
    act(() => script.view.select({ start: 'requestLeave#1' }));
    press(stepInto);
    await waitFor(() => expect(place()).toBe('1'));
    expect(script.view.get().selection).toEqual({ context: 'welcome' });
    expect(lit()).toMatch(contextLit);
  });
});

describe('a step to the next context', () => {
  it('leave the context of the place looked at for the next, whoever is selected', async () => {
    const script = looking();
    await movedBack(toStop);
    // Selected in the Debugger while the page looks at a place of another's: that one would be
    // left, the place looked at come to again at every press.
    act(() => script.view.select({ start: 'requestLeave#1' }));
    fireEvent.click(screen.getByRole('button', { name: nextContext }));
    expect(script.sentOf('stepTo')).toMatchObject([
      { way: 'context', of: { context: 'welcome' }, from: { moment: 3 } },
    ]);
  });

  it('never goes back in time: one gone to where it stands, before the place looked at, is the present', async () => {
    // Nothing of another's ran after the place looked at: the session answers where the one gone
    // to stands, a place before this one.
    const stands = { moment: 3 };
    const script = looking(noPanel, ({ kind }) =>
      kind === 'stepTo' ? { result: { place: stands } } : undefined,
    );
    const { moments, run } = script.view.get();
    const last = moments.length - 1;
    expect(moments[last]?.stream).toBe(streamOf({ start: 'requestLeave#1' }));
    expect(last).toBeGreaterThan(stands.moment);
    // A step of its last stretch: after everything the other context ran.
    act(() => script.view.look({ run: run?.run ?? -1, moment: last, step: 0 }));
    expect(script.view.get().position).toMatchObject({ moment: last, step: 0 });
    press(nextContext);
    await waitFor(() => expect(lit()).toMatch(contextLit));
    expect(script.view.get().position).toBeUndefined();
  });
});

describe('the steps, by what they lead to', () => {
  it('go out only of a function that a line called', async () => {
    looking();
    await movedBack(toStop);
    // `welcome` was called by no line of the person's.
    await waitFor(() => expect(marksOf('replay')).toEqual(['18']));
    expect(control(stepOut)).toHaveProperty('disabled', true);
  });

  it('ask the session by the paths ticked as they stand at the press', () => {
    const script = looking();
    fireEvent.click(screen.getByRole('button', { name: shownOnTimeline }));
    fireEvent.click(screen.getByRole('checkbox', { name: ownPath }));
    press(stepInto);
    expect(script.sentOf('stepTo')).toMatchObject([
      { way: 'into', paths: { shown: [], hidden: [] } },
    ]);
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

describe('Play, with breakpoints', () => {
  const stopping = {
    kind: 'breakpoints',
    at: [{ module: '/pkg/main', line: 12, on: true, stands: true }],
    on: true,
  } as const;
  it('goes on from the place looked at, and stands where the session says it stopped', async () => {
    const script = looking();
    script.tell(stopping);
    await movedBack(toStop);
    press(playOn);
    expect(script.sentOf('play')).toEqual([{ kind: 'play', from: { moment: 3 } }]);
    expect(place()).toBeUndefined();
    script.tell({ kind: 'hit', place: { moment: 1 }, hits: 1, missed: false, cutMove: undefined });
    expect(place()).toBe('1');
    expect(document.body.textContent).toContain('At a breakpoint');
  });
});

describe('a look while a step is under way', () => {
  /** The frame with a step asked for, and what answers it once called: the run plays meanwhile. */
  function stepUnderWay() {
    const { promise, resolve } = Promise.withResolvers<void>();
    const script = looking();
    const { send } = script.transport;
    vi.spyOn(script.transport, 'send').mockImplementation(async (command) => {
      const answer = await send(command);
      if (command.kind !== 'stepTo') {
        return answer;
      }
      await promise;
      return { kind: 'done', result: { place: { moment: 3 }, short: 'left' } } as typeof answer;
    });
    const plays = () => {
      const { run } = script.view.get();
      script.tell({ ...(run as NonNullable<typeof run>), paused: false });
    };
    return { script, plays, answer: () => act(async () => resolve()) };
  }

  it('from the present, stays where it looks as the step ends', async () => {
    const { script, plays, answer } = stepUnderWay();
    press(stepOver);
    plays();
    press(savedMark);
    const at = place();
    expect(at).toBeDefined();
    expect(script.sentOf('pause')).toHaveLength(1);
    await answer();
    expect(place()).toBe(at);
  });

  it('from the past, pauses the run too, and stays', async () => {
    const { script, plays, answer } = stepUnderWay();
    await movedBack(toStop);
    const before = script.sentOf('pause').length;
    press(stepOver);
    plays();
    press(savedMark);
    const at = place();
    expect(script.sentOf('pause')).toHaveLength(before + 1);
    await answer();
    expect(place()).toBe(at);
  });

  it('with none, a pause leaves the page at the present', async () => {
    const { answer } = stepUnderWay();
    await movedBack(toStop);
    press(stepOver);
    await answer();
    await waitFor(() => expect(place()).toBeUndefined());
  });
});
