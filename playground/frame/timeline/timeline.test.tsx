/**
 * @vitest-environment happy-dom
 *
 * The position looked at, through the frame's timeline: the run's history walked back and
 * forward a line at a time, across whatever ran, the debugger and the code showing each place,
 * and the ways back to the present.
 */

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { LoadPanel, PanelModule } from '../../kit/panel.ts';
import { scripted } from '../../kit/scripted.test-kit.ts';
import { ended, ready, waiting } from '../../panels/testing/leave.test-kit.ts';
import { welcomeStop } from '../../panels/testing/leave-history.test-kit.ts';
import { awaitedInLibrary, waitingInLibrary } from '../../panels/testing/leave-library.test-kit.ts';
import { Selecting } from '../dock/outbox.test-kit.tsx';
import { Frame } from '../frame.tsx';

afterEach(cleanup);

const noPanel: LoadPanel = () => Promise.reject(new Error('none'));

function looking(loadPanel: LoadPanel = noPanel) {
  const script = scripted();
  render(<Frame loadPanel={loadPanel} source={{ read: script.read }} view={script.view} />);
  script.tell(...waiting);
  return script;
}

const back = /^Back: /u;
const forward = /^Forward/u;
const play = /^Play/u;
const outboxTab = /^Outbox/u;
const SELECT_MAIN = 'Whole of main';
const NEXT = 'Next line';
const startAwait = /^requestLeave 1: Awaiting approve, /u;
const saveRow = /^1\s*Awaiting timer/u;
const returnedMark = /^welcome.*: Returned, /u;
/**
 * How many presses of Back lead from the present to a place: the start's stop, the context's
 * save, its stop, the line it ran before, its beginning, the start's.
 */
const toLast = 1;
const toStop = 3;
const toLineBefore = toStop + 1;
const toFirst = toLineBefore + 2;
const minutesOn = 5;
const OF_START = 'Replay of requestLeave 1';
const OF_CONTEXT = 'Replay of welcome';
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
/** Presses Back `times` times, each once the walk before it arrived. */
async function pressBack(times: number) {
  for (let pressed = 0; pressed < times; pressed += 1) {
    const before = place();
    press(back);
    // biome-ignore lint/performance/noAwaitInLoops: a person steps one at a time.
    await waitFor(() => expect(place()).not.toBe(before));
  }
}

describe('the position looked at', () => {
  it('cannot go back while nothing has happened', () => {
    const script = scripted();
    render(<Frame loadPanel={noPanel} source={{ read: script.read }} view={script.view} />);
    script.tell(...ready);
    expect(screen.getByRole('button', { name: back })).toHaveProperty('disabled', true);
  });

  it('goes back from the present to the last moment, whatever ran it, nothing selected', async () => {
    looking();
    expect(line()?.getAttribute('data-line')).toBe('present');
    await pressBack(1);
    expect(timeline()).toContain(OF_START);
    expect(line()?.getAttribute('data-line')).toBe('position');
    // The moment before is another stream's: the walk crosses to it.
    await pressBack(1);
    expect(timeline()).toContain(OF_CONTEXT);
  });

  it('walks the lines a stretch ran, the code and the values following', async () => {
    const script = looking();
    await pressBack(toStop);
    // The context's stop: the statement that awaits its timer, the last step it owns.
    await waitFor(() => expect(marksOf('replay')).toEqual(['18']));
    expect(document.body.textContent).toContain(`Replay, step ${welcomeStop + 1}`);
    await pressBack(toLineBefore - toStop);
    await waitFor(() => expect(marksOf('replay')).toEqual(['17']));
    expect(script.sentOf('variables').at(-1)).toMatchObject({ stream: 'context:welcome', at: 1 });
    expect(document.body.textContent).not.toContain('This panel stopped working');
    // Before its first line, the moments before: it began, and the start began.
    await pressBack(toFirst - toLineBefore);
    expect(timeline()).toContain(OF_START);
    expect(screen.getByRole('button', { name: back })).toHaveProperty('disabled', true);
  });

  it('walks forward by Next line, and past the last moment is the present again', async () => {
    looking();
    await pressBack(toLast + 1);
    press(NEXT);
    await waitFor(() => expect(timeline()).toContain(OF_START));
    press(NEXT);
    await waitFor(() => expect(timeline()).not.toContain('Replay'));
    expect(screen.getByRole('button', { name: forward })).toBeDefined();
    expect(line()?.getAttribute('data-line')).toBe('present');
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
    await pressBack(1);
    expect(timeline()).toContain('09:00');
    expect(timeline()).not.toContain('09:05');
  });

  it('is the present again at Play, which plays', async () => {
    const script = looking();
    await pressBack(1);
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
  it('is the one of the place at every Back and every Forward, whatever was selected', async () => {
    const script = looking();
    act(() => script.view.select({ context: 'welcome' }));
    await pressBack(toLast);
    expect(lit()).toMatch(startLit);
    // The debugger is its too: a start's stops, where a context has saves.
    expect(document.body.textContent).toContain('Awaits, not saved');
    await pressBack(1);
    expect(lit()).toMatch(contextLit);
    press(NEXT);
    await waitFor(() => expect(lit()).toMatch(startLit));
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
    await pressBack(1);
    press(play);
    expect(lit()).toBeUndefined();
    act(() => script.view.select({ context: 'welcome' }));
    await pressBack(1);
    expect(lit()).toMatch(startLit);
    press(play);
    expect(lit()).toMatch(contextLit);
  });
});

describe('the walk, over a run that waited in a library', () => {
  const throughLibraries = 'Step through libraries';

  it('passes over what stood there, until asked to stop there too', async () => {
    const script = looking();
    // No library is linked yet: nothing to ask.
    expect(screen.queryByRole('button', { name: throughLibraries })).toBeNull();
    script.tell(...waitingInLibrary.slice(waiting.length));
    await pressBack(1);
    // The library's save and its await passed over, the answer before them stood on.
    expect(place()).toBe('5');
    press(throughLibraries);
    expect(place()).toBe('5');
    press(NEXT);
    await waitFor(() => expect(place()).toBe(String(awaitedInLibrary)));
    press(throughLibraries);
    // What is stood on does not change with it: only where the walk goes next.
    expect(place()).toBe(String(awaitedInLibrary));
    press(NEXT);
    await waitFor(() => expect(line()?.getAttribute('data-line')).toBe('present'));
  });
});

describe('the position looked at, as something else is selected', () => {
  it('stays where it is while another context is selected', async () => {
    const script = looking();
    await pressBack(1);
    act(() => script.view.select({ context: 'welcome' }));
    expect(timeline()).toContain(OF_START);
    fireEvent.click(screen.getByRole('button', { name: 'Everything' }));
    expect(timeline()).toContain(OF_START);
  });

  it("stays where it is at a selection made from a plug-in's panel", async () => {
    const script = looking(() => Promise.resolve({ default: Selecting } as PanelModule<never>));
    await pressBack(1);
    press(outboxTab);
    fireEvent.click(await screen.findByRole('button', { name: SELECT_MAIN }));
    expect(script.view.get().selection).toEqual({ start: 'main' });
    expect(timeline()).toContain(OF_START);
  });

  it('reads what is selected as it stood at the position', async () => {
    const script = looking();
    // The start's last moment came after the context's stop: the context stood there by then.
    await pressBack(toLast);
    act(() => script.view.select({ context: 'welcome' }));
    await waitFor(() =>
      expect(script.sentOf('variables').at(-1)).toMatchObject({
        stream: 'context:welcome',
        at: welcomeStop,
      }),
    );
    // Back past its stop, its line and its beginning, to the start's: nothing of it is read.
    await pressBack(toFirst - toLast);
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
    await pressBack(1);
    expect(script.sentOf('pause')).toHaveLength(1);
    await pressBack(1);
    press(NEXT);
    expect(script.sentOf('pause')).toHaveLength(1);
  });

  it('pauses nothing where the run is over', async () => {
    const script = looking();
    script.tell(...ended.finished);
    await pressBack(1);
    expect(timeline()).toContain('Replay of');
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
      othersFrom: 0,
    });
    await pressBack(toStop);
    expect(document.body.textContent).toContain(`Replay, step ${welcomeStop + 1}`);
    expect(document.body.textContent).toContain('Earlier steps are no longer kept');
  });
});

describe("a record that dropped a library's steps alone", () => {
  it('says so in the stretch that lost some only where the walk goes through libraries', async () => {
    const script = looking();
    await pressBack(toStop);
    // A library is linked, so the walk may be asked to go through it.
    script.tell(...waitingInLibrary.slice(waiting.length));
    script.tell({
      kind: 'record',
      stream: 'context:welcome',
      first: 0,
      last: welcomeStop + 2,
      // The library's steps are gone up to the third, the person's all held.
      authorsFrom: 0,
      othersFrom: 3,
    });
    expect(document.body.textContent).not.toContain('Earlier steps are no longer kept');
    press('Step through libraries');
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
        stood: { state: 'running', waits: [] },
      },
      {
        kind: 'moment',
        moment: 6,
        stream: 'context:welcome',
        step: welcomeStop + 1,
        at: (last?.at ?? 0) + 1,
        site: undefined,
        what: { kind: 'returned', value: null },
        stood: { state: 'returned', waits: [] },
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
