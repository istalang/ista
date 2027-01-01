/**
 * @vitest-environment happy-dom
 *
 * The position looked at, through the frame's timeline: its line moved along the run's history by
 * the keys of a slider, a line at a time across whatever ran, the debugger and the code showing
 * each place, and the ways back to the present.
 */

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { PanelModule } from '../../kit/panel.ts';
import { scripted } from '../../kit/scripted.test-kit.ts';
import { dueHeld, ended, ready, waiting } from '../../panels/testing/leave.test-kit.ts';
import { welcomeStop } from '../../panels/testing/leave-history.test-kit.ts';
import { waitingInLibrary } from '../../panels/testing/leave-library.test-kit.ts';
import { diskSource } from '../code/edited-source.test-kit.ts';
import { Frame } from '../frame.tsx';
import { Selecting } from '../places/outbox.test-kit.tsx';
import {
  contextLit,
  control,
  FIRST,
  line,
  lit,
  looking,
  marksOf,
  minutesOn,
  movedBack,
  movedOn,
  noPanel,
  OF_CONTEXT,
  outboxTab,
  place,
  play,
  press,
  returnedMark,
  SELECT_MAIN,
  savedMark,
  saveRow,
  slider,
  startAwait,
  startLit,
  stepNames,
  stoodSaid,
  timeline,
  toLineBefore,
  toStop,
  toTheEnd,
} from './looking.test-kit.tsx';
import { allShown } from './model/rows-shown.ts';
import { scaleOf, scaleTurns } from './model/scale.ts';
import { timelineOf } from './model/timeline-model.ts';

const dueAndHeld = /A timer, due and held/u;
/** How wide the tracks are drawn, past their head. */
const pixelsWide = /\+ (?<wide>[\d.]+)px/u;

afterEach(cleanup);

describe('the line, as a slider', () => {
  it('says the line it stands on as a slider does, and goes far by its other keys', async () => {
    looking();
    await movedBack(toLineBefore);
    const at = (name: string) => slider().getAttribute(`aria-${name}`);
    await waitFor(() => expect(stoodSaid()).toContain(OF_CONTEXT));
    expect(Number(at('valuenow'))).toBeLessThan(Number(at('valuemax')));
    fireEvent.keyDown(slider(), { key: 'PageUp' });
    await waitFor(() => expect(place()).toBeUndefined());
    expect(at('valuenow')).toBe(at('valuemax'));
    fireEvent.keyDown(slider(), { key: 'PageDown' });
    await waitFor(() => expect(place()).toBe(FIRST));
  });
});

describe('the line, as a slider at the present', () => {
  it.each([
    ['returned', ended.finished, 'requestLeave 1, returned, '],
    ['stopped as it waited', ended.stopped, 'requestLeave 1, awaiting, ended, '],
  ])('says how what is selected stands, once it %s', (_how, events, said) => {
    const script = scripted();
    render(<Frame loadPanel={noPanel} source={diskSource(script.view)} view={script.view} />);
    act(() => {
      script.tell(...events);
      script.view.select({ start: 'requestLeave#1' });
    });
    expect(slider().getAttribute('aria-valuetext')).toContain(said);
  });
});

describe("the timeline's scale", () => {
  it('draws its columns as wide as it says, the line still where the page looks', async () => {
    looking();
    await movedBack(1);
    const wide = () =>
      Number(
        pixelsWide.exec(screen.getByRole('group', { name: 'What ran' }).style.width)?.groups?.wide,
      );
    const [before, looked] = [wide(), place()];
    fireEvent.change(screen.getByRole('slider', { name: 'Scale' }), { target: { value: '1' } });
    expect(wide()).toBeGreaterThan(before);
    fireEvent.change(screen.getByRole('slider', { name: 'Scale' }), { target: { value: '-1' } });
    expect(wide()).toBeLessThan(before);
    // The scale is of how it is drawn alone: the place looked at is the same.
    expect(place()).toBe(looked);
  });

  it('is kept by the browser: the page opened again has it as it was left', async () => {
    const scale = () => screen.getByRole<HTMLInputElement>('slider', { name: 'Scale' });
    looking();
    await movedBack(1);
    fireEvent.change(scale(), { target: { value: '1' } });
    cleanup();
    // A page of its own, with nothing of the first but what the browser kept.
    const script = scripted();
    render(<Frame loadPanel={noPanel} source={diskSource(script.view)} view={script.view} />);
    script.tell(...waiting);
    await waitFor(() => expect(scale().value).toBe('1'));
  });

  it('writes fewer times on its ruler where columns are narrow, each still told from the day before it', () => {
    const script = looking();
    script.tell(...ended.finished);
    const viewed = script.view.get();
    const { labels, ruler } = timelineOf(viewed, new Map(), allShown, scaleOf(-scaleTurns));
    expect(ruler.length).toBeLessThan(labels.length);
    expect(timelineOf(viewed, new Map(), allShown).ruler.map(({ words }) => words)).toEqual(labels);
    for (const [at, { column, words }] of ruler.entries()) {
      // A day began in a column since the time written before: this one says its day.
      const since = labels.slice((ruler[at - 1]?.column ?? -1) + 1, column + 1);
      expect(words.includes(',')).toBe(since.some((label) => label.includes(',')));
    }
  });
});

describe('the position looked at', () => {
  it('has no line to move, and no step to take, while nothing has happened', () => {
    const script = scripted();
    render(<Frame loadPanel={noPanel} source={diskSource(script.view)} view={script.view} />);
    script.tell(...ready);
    expect(screen.queryByRole('slider')).toBeNull();
    for (const name of [...stepNames, toTheEnd]) {
      expect(control(name)).toHaveProperty('disabled', true);
    }
  });

  it('goes back from the present to what ran before, whatever ran it, nothing selected', async () => {
    looking();
    expect(line()?.getAttribute('data-line')).toBe('present');
    // The present is the start's stop: the moment before is another stream's.
    await movedBack(1);
    await waitFor(() => expect(timeline()).toContain('Replay'));
    expect(stoodSaid()).toContain(OF_CONTEXT);
    expect(line()?.getAttribute('data-line')).toBe('position');
  });

  it('walks the lines a stretch ran, the code and the values following', async () => {
    const script = looking();
    await movedBack(toStop);
    // The context's stop: the statement that awaits its timer, the last step it owns.
    await waitFor(() => expect(marksOf('replay')).toEqual(['18']));
    await movedBack(toLineBefore - toStop);
    await waitFor(() => expect(marksOf('replay')).toEqual(['17']));
    expect(script.sentOf('variables').at(-1)).toMatchObject({ stream: 'context:welcome', at: 1 });
    expect(document.body.textContent).not.toContain('This panel stopped working');
    // Before its first line it only began, which is no place: the start has no line recorded here.
    const first = place();
    fireEvent.keyDown(slider(), { key: 'ArrowLeft' });
    expect(place()).toBe(first);
  });

  it('goes on the same way, and the last moment is the present again', async () => {
    looking();
    await movedBack(toLineBefore);
    movedOn();
    await waitFor(() => expect(place()).toBe('3'));
    movedOn();
    await waitFor(() => expect(timeline()).not.toContain('Replay'));
    expect(line()?.getAttribute('data-line')).toBe('present');
  });

  it('goes to the first line and to the end by the keys of a slider, running nothing', async () => {
    const script = looking();
    await movedBack(1);
    fireEvent.keyDown(slider(), { key: 'Home' });
    await waitFor(() => expect(place()).toBe(FIRST));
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
    script.tell({ kind: 'clock', now: started + minutesOn * minute });
    expect(timeline()).toContain('09:05');
    await movedBack(1);
    expect(timeline()).toContain('09:00');
    expect(timeline()).not.toContain('09:05');
  });

  it('is the present again at Play, which plays', async () => {
    const script = looking();
    await movedBack(1);
    fireEvent.click(await waitFor(() => control(play)));
    expect(timeline()).not.toContain('Replay');
    expect(script.sentOf('play')).toHaveLength(1);
  });
});

describe('the context selected, as the place looked at moves', () => {
  it('is the one of the place at every move of the line, whatever was selected', async () => {
    const script = looking();
    act(() => script.view.select({ start: 'requestLeave#1' }));
    await movedBack(toStop);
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
    expect(stoodSaid()).toContain(OF_CONTEXT);
  });

  it('is again what was selected before looking back, at the present', async () => {
    const script = looking();
    act(() => script.view.select({ start: 'requestLeave#1' }));
    await movedBack(1);
    expect(lit()).toMatch(contextLit);
    fireEvent.click(await waitFor(() => control(play)));
    expect(lit()).toMatch(startLit);
  });
});

describe('the line moved, over a run that waited in a library', () => {
  it('passes over what stood there', async () => {
    const script = looking();
    script.tell(...waitingInLibrary.slice(waiting.length));
    await movedBack(1);
    // The stretch that began no line shown and awaited in the library has no column, its answer
    // none either: the stop before it is stood on.
    expect(place()).toBe('3');
  });
});

describe('the position looked at, as something else is selected', () => {
  it('stays where it is while another context is selected', async () => {
    const script = looking();
    await movedBack(1);
    act(() => script.view.select({ start: 'requestLeave#1' }));
    expect(stoodSaid()).toContain(OF_CONTEXT);
    fireEvent.click(screen.getByRole('button', { name: 'Everything' }));
    expect(stoodSaid()).toContain(OF_CONTEXT);
  });

  it("stays where it is at a selection made from a plug-in's panel", async () => {
    const script = looking(() => Promise.resolve({ default: Selecting } as PanelModule<never>));
    await movedBack(1);
    press(outboxTab);
    fireEvent.click(await screen.findByRole('button', { name: SELECT_MAIN }));
    expect(script.view.get().selection).toEqual({ start: 'main' });
    expect(stoodSaid()).toContain(OF_CONTEXT);
  });

  it('reads what is selected as it stood at the position', async () => {
    const script = looking();
    await movedBack(toStop);
    act(() => script.view.select({ start: 'requestLeave#1' }));
    act(() => script.view.select({ context: 'welcome' }));
    await waitFor(() =>
      expect(script.sentOf('variables').at(-1)).toMatchObject({
        stream: 'context:welcome',
        at: welcomeStop,
      }),
    );
    // Before it began nothing of it is read.
    act(() => script.view.look({ run: 1, moment: 0 }));
    act(() => script.view.select({ context: 'welcome' }));
    expect(document.body.textContent).toContain('It had not begun yet at this moment');
  });

  it('is set by a press on a mark of the past, which stands as the replay there', async () => {
    looking();
    press(savedMark);
    expect(stoodSaid()).toContain(OF_CONTEXT);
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
  it('is walked by what it still holds', async () => {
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
    await movedBack(toStop);
    await waitFor(() => expect(marksOf('replay')).toEqual(['18']));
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
        ranIn: [],
        moment: 5,
        stream: 'context:welcome',
        step: welcomeStop,
        at: (last?.at ?? 0) + 1,
        site: undefined,
        what: { kind: 'answered', on: { kind: 'timer', timer: 1, until: 0 } },
        stood: { state: 'running', waits: [] },
      },
      {
        kind: 'moment',
        ranIn: [],
        moment: 6,
        stream: 'context:welcome',
        step: welcomeStop + 1,
        at: (last?.at ?? 0) + 1,
        site: undefined,
        what: { kind: 'returned' },
        stood: { state: 'returned', waits: [] },
      },
    );
    expect(screen.getByRole('button', { name: savedMark })).toBeDefined();
    expect(screen.getByRole('button', { name: returnedMark })).toBeDefined();
  });

  it('lets a due timer through while the run lives, and says it never went off once it ended', () => {
    const script = scripted();
    render(<Frame loadPanel={noPanel} source={diskSource(script.view)} view={script.view} />);
    act(() => {
      script.tell(...dueHeld);
    });
    expect(screen.getByRole('button', { name: dueAndHeld })).toBeDefined();
    const over = ended.stopped.filter(({ kind }) => kind === 'run').slice(-1);
    act(() => {
      script.tell(...over);
    });
    expect(screen.queryByRole('button', { name: dueAndHeld })).toBeNull();
    expect(document.body.innerHTML).toContain('never went off');
  });

  it('labels a column by its time, the day once', () => {
    looking();
    const labels = timeline();
    expect(labels).toContain('2 Mar, 09:00');
    expect(labels).not.toContain('Mon 2 Mar, 09:0009:00');
  });
});
