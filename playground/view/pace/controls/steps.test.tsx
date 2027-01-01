/**
 * @vitest-environment happy-dom
 *
 * The timeline's steps as the page asks and shows them: what is asked of the session by a button
 * or a key, from where the context selected stands, and where the page stands by the answer.
 */

import { ownCodeShown, type Place, streamOf } from '@istalang/ista/playground';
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
  noPanel,
  place,
  press,
  savedMark,
  startLit,
  stepBack,
  stepBackInto,
  stepInto,
  stepOut,
  stepOver,
  toStop,
  toTheEnd,
} from '../../../frame/timeline/looking.test-kit.tsx';
import { isMac } from '../../../kit/words/keys.ts';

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

const start = { start: 'requestLeave#1' };

/** The page looking at a step of the start's last stretch, each step answered by the next of `places`. */
function stoodInStart(places: readonly Place[] = [{ moment: 1 }]) {
  const left = [...places];
  const script = looking(noPanel, ({ kind }) =>
    kind === 'stepTo' ? { result: { place: left.shift() } } : undefined,
  );
  const { moments, run } = script.view.get();
  const began = { run: run?.run ?? -1, moment: moments.length - 1, step: 0 };
  act(() => script.view.look(began));
  return { script, began, stream: moments[began.moment]?.stream };
}

describe('a step back', () => {
  it('undoes the step forward: the place it began at and its context, the session not asked', async () => {
    const { script, began, stream } = stoodInStart();
    expect(stream).toBe(streamOf(start));
    press(stepInto);
    await waitFor(() => expect(place()).toBe('1'));
    expect(script.view.get().selection).toEqual({ context: 'welcome' });
    press(stepBack);
    expect(script.view.get().position).toEqual(began);
    expect(script.view.get().selection).toEqual(start);
    expect(script.sentOf('stepTo').map(({ way }) => way)).toEqual(['into']);
  });

  it('undoes one step after another, the last first', async () => {
    const { script, began } = stoodInStart([{ moment: 1 }, { moment: 2, step: 1 }]);
    press(stepOver);
    await waitFor(() => expect(script.view.get().position).toMatchObject({ moment: 1 }));
    press(stepOver);
    await waitFor(() => expect(script.view.get().position).toMatchObject({ moment: 2, step: 1 }));
    press(stepBack);
    expect(script.view.get().position).toMatchObject({ moment: 1 });
    press(stepBack);
    expect(script.view.get().position).toEqual(began);
    expect(script.sentOf('stepTo').map(({ way }) => way)).toEqual(['over', 'over']);
  });

  it('asks the session from a place no step came to, its own steps forgotten', async () => {
    const { script, began } = stoodInStart();
    press(stepInto);
    await waitFor(() => expect(place()).toBe('1'));
    // Gone elsewhere by hand: where the step began is no longer what is before this place.
    act(() => script.view.look({ run: began.run, moment: 2, step: 1 }));
    press(stepBack);
    await waitFor(() =>
      expect(script.sentOf('stepTo').map(({ way }) => way)).toEqual(['into', 'back']),
    );
  });
});

describe('a step back into', () => {
  /** The page looking at a step, a step back into answered `inside` and any other step `place`. */
  function stoodWhere(inside?: Place, landed: Place = { moment: 1 }) {
    const script = looking(noPanel, (command) => {
      if (command.kind !== 'stepTo') {
        return;
      }
      return { result: { place: command.way === 'backInto' ? inside : landed } };
    });
    const { moments, run } = script.view.get();
    const began = { run: run?.run ?? -1, moment: moments.length - 1, step: 0 };
    act(() => script.view.look(began));
    return { script, began };
  }
  const ways = (script: ReturnType<typeof looking>) =>
    script.sentOf('stepTo').map(({ way }) => way);

  it('asks the session what returned there, by button and by key, and stands inside it', async () => {
    const { script } = stoodWhere({ moment: 2, step: 1 });
    press(stepBackInto);
    await waitFor(() => expect(script.view.get().position).toMatchObject({ moment: 2, step: 1 }));
    fireEvent.keyDown(document.body, { key: 'F11', [isMac() ? 'metaKey' : 'ctrlKey']: true });
    await waitFor(() => expect(ways(script)).toEqual(['backInto', 'backInto']));
  });

  it('is the step back where nothing returned: the step forward undone, the session asked no more', async () => {
    const { script, began } = stoodWhere();
    press(stepOver);
    await waitFor(() => expect(place()).toBe('1'));
    press(stepBackInto);
    await waitFor(() => expect(script.view.get().position).toEqual(began));
    expect(ways(script)).toEqual(['over', 'backInto']);
  });

  it('is the step back of the session from a place no step came to', async () => {
    const { script } = stoodWhere();
    press(stepBackInto);
    await waitFor(() => expect(ways(script)).toEqual(['backInto', 'back']));
  });

  it('is no step forward: a step back after it asks the session, undoing nothing', async () => {
    const { script, began } = stoodWhere({ moment: 2, step: 1 });
    press(stepOver);
    await waitFor(() => expect(place()).toBe('1'));
    act(() => script.view.look({ run: began.run, moment: 3 }));
    press(stepBackInto);
    await waitFor(() => expect(script.view.get().position).toMatchObject({ moment: 2, step: 1 }));
    press(stepBack);
    await waitFor(() => expect(ways(script)).toEqual(['over', 'backInto', 'back']));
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
