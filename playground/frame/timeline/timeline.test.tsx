/**
 * @vitest-environment happy-dom
 *
 * The position looked at, through the frame's timeline: its line moved along the run's history by
 * the keys of a slider, a line at a time across whatever ran, the debugger and the code showing
 * each place, and the ways back to the present.
 */

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { LoadPanel, PanelModule } from '../../kit/panel.ts';
import { scripted } from '../../kit/scripted.test-kit.ts';
import { ended, ready, waiting } from '../../panels/testing/leave.test-kit.ts';
import { welcomeStop } from '../../panels/testing/leave-history.test-kit.ts';
import { waitingInLibrary } from '../../panels/testing/leave-library.test-kit.ts';
import { Selecting } from '../dock/outbox.test-kit.tsx';
import { Frame } from '../frame.tsx';

afterEach(cleanup);

const noPanel: LoadPanel = () => Promise.reject(new Error('none'));

function looking(loadPanel: LoadPanel = noPanel, answered?: Parameters<typeof scripted>[0]) {
  const script = scripted(answered);
  render(<Frame loadPanel={loadPanel} source={{ read: script.read }} view={script.view} />);
  script.tell(...waiting);
  return script;
}

const play = /^Play/u;
const stepOver = /^Step over: /u;
const stepInto = /^Step into: /u;
const stepOut = /^Step out: /u;
const nextContext = /^Next context: /u;
const toTheEnd = /^To the end: /u;
const stepNames = [/^Step back: /u, stepOver, stepInto, stepOut, nextContext];
const outboxTab = /^Outbox/u;
const SELECT_MAIN = 'Whole of main';
const startAwait = /^requestLeave 1: Awaiting approve, /u;
const saveRow = /^1\s*Awaiting timer/u;
const returnedMark = /^welcome.*: Returned, /u;
/**
 * How many moves back lead from the present, the start's stop, to a place: the context's save, its
 * stop, the line it ran before, its beginning, the start's.
 */
const toSave = 1;
const toStop = 2;
const toLineBefore = toStop + 1;
const toFirst = toLineBefore + 2;
const minutesOn = 5;
const OF_START = 'requestLeave 1, before its first line';
const OF_CONTEXT = 'welcome, ada@example.com, line ';
const savedMark = /^welcome.*: Awaiting timer, saved/u;
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const timeline = () => screen.getByRole('region', { name: 'Timeline' }).textContent ?? '';
const marksOf = (mark: string) =>
  [...document.querySelectorAll(`[data-mark="${mark}"]`)].map((marked) =>
    marked.getAttribute('data-line'),
  );
/** Where the timeline's line stands: at the present, or at the position. */
const line = () => document.querySelector('[data-line="present"], [data-line="position"]');
/** The place the line stands at, by its moment and step; undefined at the present. */
const place = () => line()?.getAttribute('data-place') ?? undefined;
const slider = () => screen.getByRole('slider', { name: 'Where you look in the run' });
/** Moves the line back `times` times, each once the move before it arrived. */
async function movedBack(times: number) {
  for (let moved = 0; moved < times; moved += 1) {
    const before = place();
    fireEvent.keyDown(slider(), { key: 'ArrowLeft' });
    // biome-ignore lint/performance/noAwaitInLoops: a person moves one at a time.
    await waitFor(() => expect(place()).not.toBe(before));
  }
}
const movedOn = () => fireEvent.keyDown(slider(), { key: 'ArrowRight' });

describe('the position looked at', () => {
  it('has no line to move, and no step to take, while nothing has happened', () => {
    const script = scripted();
    render(<Frame loadPanel={noPanel} source={{ read: script.read }} view={script.view} />);
    script.tell(...ready);
    expect(screen.queryByRole('slider')).toBeNull();
    for (const name of [...stepNames, toTheEnd]) {
      expect(screen.getByRole('button', { name })).toHaveProperty('disabled', true);
    }
  });

  it('goes back from the present to what ran before, whatever ran it, nothing selected', async () => {
    looking();
    expect(line()?.getAttribute('data-line')).toBe('present');
    // The present is the start's stop: the moment before is another stream's.
    await movedBack(1);
    expect(timeline()).toContain('Replay');
    expect(timeline()).toContain(OF_CONTEXT);
    expect(line()?.getAttribute('data-line')).toBe('position');
  });

  it('walks the lines a stretch ran, the code and the values following', async () => {
    const script = looking();
    await movedBack(toStop);
    // The context's stop: the statement that awaits its timer, the last step it owns.
    await waitFor(() => expect(marksOf('replay')).toEqual(['18']));
    expect(document.body.textContent).toContain(`Replay, step ${welcomeStop + 1}`);
    await movedBack(toLineBefore - toStop);
    await waitFor(() => expect(marksOf('replay')).toEqual(['17']));
    expect(script.sentOf('variables').at(-1)).toMatchObject({ stream: 'context:welcome', at: 1 });
    expect(document.body.textContent).not.toContain('This panel stopped working');
    // Before its first line, the moments before: it began, and the start began.
    await movedBack(toFirst - toLineBefore);
    expect(timeline()).toContain(OF_START);
    fireEvent.keyDown(slider(), { key: 'ArrowLeft' });
    expect(place()).toBe('0');
  });

  it('goes on the same way, and the last moment is the present again', async () => {
    looking();
    await movedBack(toStop);
    movedOn();
    await waitFor(() => expect(place()).toBe('3'));
    movedOn();
    await waitFor(() => expect(timeline()).not.toContain('Replay'));
    expect(line()?.getAttribute('data-line')).toBe('present');
  });

  it('goes to the first moment and to the end by the keys of a slider, running nothing', async () => {
    const script = looking();
    fireEvent.keyDown(slider(), { key: 'Home' });
    await waitFor(() => expect(place()).toBe('0'));
    fireEvent.keyDown(slider(), { key: 'End' });
    await waitFor(() => expect(line()?.getAttribute('data-line')).toBe('present'));
    expect(script.sentOf('step')).toEqual([]);
    expect(script.sentOf('stepTo')).toEqual([]);
  });
});

describe('the position looked at, by what the page shows of it', () => {
  it('shows the clock of the moment looked at', async () => {
    const script = looking();
    const minute = 60_000;
    const [first] = script.view.get().moments;
    const started = first?.at ?? 0;
    script.tell({ kind: 'clock', now: started + minutesOn * minute, started });
    expect(timeline()).toContain('09:05');
    await movedBack(1);
    expect(timeline()).toContain('09:00');
    expect(timeline()).not.toContain('09:05');
  });

  it('is the present again at Play, which plays', async () => {
    const script = looking();
    await movedBack(1);
    press(play);
    expect(timeline()).not.toContain('Replay');
    expect(script.sentOf('play')).toHaveLength(1);
  });
});

/** What the timeline draws as selected, by its track's name; undefined with nothing selected. */
const lit = () =>
  document
    .querySelector('[aria-label="What ran"] button[aria-pressed="true"]')
    ?.getAttribute('aria-label') ?? undefined;
const startLit = /^requestLeave 1, /u;
const contextLit = /^welcome/u;

describe('the context selected, as the place looked at moves', () => {
  it('is the one of the place at every move of the line, whatever was selected', async () => {
    const script = looking();
    act(() => script.view.select({ start: 'requestLeave#1' }));
    await movedBack(toSave);
    expect(lit()).toMatch(contextLit);
    movedOn();
    await waitFor(() => expect(lit()).toMatch(startLit));
    // The debugger is its too: a start's stops, where a context has saves.
    expect(document.body.textContent).toContain('Awaits, not saved');
  });

  it('is the one of a mark pressed, or of a save pressed in the debugger', async () => {
    const script = looking();
    act(() => script.view.select({ start: 'requestLeave#1' }));
    press(savedMark);
    expect(lit()).toMatch(contextLit);
    press(startAwait);
    expect(lit()).toMatch(startLit);
    act(() => script.view.select({ context: 'welcome' }));
    fireEvent.click(await screen.findByRole('button', { name: saveRow }));
    expect(lit()).toMatch(contextLit);
    expect(timeline()).toContain(OF_CONTEXT);
  });

  it('is again what was selected before looking back, at the present', async () => {
    const script = looking();
    act(() => script.view.select({ start: 'requestLeave#1' }));
    await movedBack(1);
    expect(lit()).toMatch(contextLit);
    press(play);
    expect(lit()).toMatch(startLit);
  });
});

describe('the line moved, over a run that waited in a library', () => {
  it('passes over what stood there', async () => {
    const script = looking();
    script.tell(...waitingInLibrary.slice(waiting.length));
    await movedBack(1);
    // The library's save and its await passed over, the answer before them stood on.
    expect(place()).toBe('5');
  });
});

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

  it('stand at the place answered, its context selected, and say why one stopped short', async () => {
    looking(noPanel, ({ kind }) =>
      kind === 'stepTo' ? { result: { place: { moment: 1 }, short: 'person' } } : undefined,
    );
    press(stepOver);
    await waitFor(() => expect(place()).toBe('1'));
    expect(lit()).toMatch(contextLit);
    expect(document.body.textContent).toContain('The step stopped: ');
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

describe('the position looked at, as something else is selected', () => {
  it('stays where it is while another context is selected', async () => {
    const script = looking();
    await movedBack(1);
    act(() => script.view.select({ start: 'requestLeave#1' }));
    expect(timeline()).toContain(OF_CONTEXT);
    fireEvent.click(screen.getByRole('button', { name: 'Everything' }));
    expect(timeline()).toContain(OF_CONTEXT);
  });

  it("stays where it is at a selection made from a plug-in's panel", async () => {
    const script = looking(() => Promise.resolve({ default: Selecting } as PanelModule<never>));
    await movedBack(1);
    press(outboxTab);
    fireEvent.click(await screen.findByRole('button', { name: SELECT_MAIN }));
    expect(script.view.get().selection).toEqual({ start: 'main' });
    expect(timeline()).toContain(OF_CONTEXT);
  });

  it('reads what is selected as it stood at the position', async () => {
    const script = looking();
    await movedBack(toSave);
    act(() => script.view.select({ start: 'requestLeave#1' }));
    act(() => script.view.select({ context: 'welcome' }));
    await waitFor(() =>
      expect(script.sentOf('variables').at(-1)).toMatchObject({
        stream: 'context:welcome',
        at: welcomeStop,
      }),
    );
    // Back past its stop, its line and its beginning, to the start's: nothing of it is read.
    await movedBack(toFirst - toSave);
    act(() => script.view.select({ context: 'welcome' }));
    expect(document.body.textContent).toContain('It had not begun yet at this moment');
  });

  it('is set by a press on a mark of the past, which stands as the replay there', async () => {
    looking();
    press(savedMark);
    expect(timeline()).toContain(OF_CONTEXT);
    await waitFor(() => expect(marksOf('replay')).toEqual(['18']));
  });
});

describe('looking back, begun and ended', () => {
  it('pauses a program that plays as it begins, and only then', async () => {
    const script = looking();
    await movedBack(1);
    expect(script.sentOf('pause')).toHaveLength(1);
    await movedBack(1);
    movedOn();
    expect(script.sentOf('pause')).toHaveLength(1);
  });

  it('pauses nothing where the run is over', async () => {
    const script = looking();
    script.tell(...ended.finished);
    await movedBack(1);
    expect(timeline()).toContain('Replay');
    expect(script.sentOf('pause')).toEqual([]);
  });
});

describe('a record that dropped its earlier steps', () => {
  it('is walked by what it still holds, and says so in the stretch that lost some', async () => {
    const script = looking();
    script.tell({
      kind: 'record',
      stream: 'context:welcome',
      // A library's step from before is still held: the person's are gone up to the third.
      first: 0,
      last: welcomeStop,
      authorsFrom: 3,
    });
    await movedBack(toStop);
    expect(document.body.textContent).toContain(`Replay, step ${welcomeStop + 1}`);
    expect(document.body.textContent).toContain('Earlier steps are no longer kept');
  });
});

describe('the timeline, by what happened', () => {
  it('keeps a mark for every stop, each said by what it was', () => {
    looking();
    expect(screen.getByRole('button', { name: savedMark })).toBeDefined();
    expect(screen.getByRole('button', { name: startAwait })).toBeDefined();
  });

  it('keeps the mark of a wait once it was answered, and marks how a thing ended', () => {
    const script = looking();
    const last = script.view.get().moments.at(-1);
    script.tell(
      {
        kind: 'moment',
        moment: 5,
        stream: 'context:welcome',
        step: welcomeStop,
        at: (last?.at ?? 0) + 1,
        site: undefined,
        what: { kind: 'answered', on: { kind: 'timer' } },
      },
      {
        kind: 'moment',
        moment: 6,
        stream: 'context:welcome',
        step: welcomeStop + 1,
        at: (last?.at ?? 0) + 1,
        site: undefined,
        what: { kind: 'returned', value: null },
      },
    );
    expect(screen.getByRole('button', { name: savedMark })).toBeDefined();
    expect(screen.getByRole('button', { name: returnedMark })).toBeDefined();
  });

  it('labels a column by its time, the day once', () => {
    looking();
    const labels = timeline();
    expect(labels).toContain('2 Mar, 09:00');
    expect(labels).not.toContain('Mon 2 Mar, 09:0009:00');
  });
});
