/**
 * @vitest-environment happy-dom
 *
 * A replay through the frame's timeline: the record of what is selected walked back and forward,
 * the debugger showing each step's values, and the two ways out of it.
 */

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { LoadPanel, PanelModule } from '../../kit/panel.ts';
import { scripted } from '../../kit/scripted.test-kit.ts';
import { ended, waiting } from '../../panels/testing/leave.test-kit.ts';
import { Selecting } from '../dock/outbox.test-kit.tsx';
import { Frame } from '../frame.tsx';

afterEach(cleanup);

function replaying(loadPanel: LoadPanel = () => Promise.reject(new Error('none'))) {
  const script = scripted();
  render(<Frame loadPanel={loadPanel} source={{ read: script.read }} view={script.view} />);
  script.tell(...waiting);
  act(() => script.view.select({ context: 'welcome' }));
  return script;
}

/** The record fixture's stops, the statements of its five steps: lines 17 and 18. */
const lastStep = 4;
const firstStop = 1;
const NEXT_LINE = 'Next line';
const back = /^Step back through welcome/u;
const forward = /^Forward/u;
const play = /^Play/u;
const outboxTab = /^Outbox/u;
const SELECT_MAIN = 'Whole of main';
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const timeline = () => screen.getByRole('region', { name: 'Timeline' }).textContent ?? '';
const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name });
/** `name` pressed once it can be: where Back and Next line lead is asked of the record first. */
async function pressed(name: string | RegExp): Promise<void> {
  await waitFor(() => {
    if (button(name).disabled) {
      throw new Error(`${name} cannot be pressed yet`);
    }
  });
  fireEvent.click(button(name));
}
/** Back pressed into a replay, or a line further back in one. */
const steppedBack = (): Promise<void> => pressed(back);
const marksOf = (mark: string) =>
  [...document.querySelectorAll(`[data-mark="${mark}"]`)].map((line) =>
    line.getAttribute('data-line'),
  );
/** The steps a replay asked the stack at; what stands is asked by its frame, never a step. */
const stepsAsked = (script: ReturnType<typeof replaying>) =>
  script.sentOf('variables').flatMap((asked) => ('at' in asked ? [asked.at] : []));

describe('a replay', () => {
  it('cannot begin while nothing is selected', () => {
    const script = replaying();
    act(() => script.view.select(undefined));
    expect(
      screen.getByRole('button', { name: 'Select a context to step back through it' }),
    ).toHaveProperty('disabled', true);
  });

  it('begins at the last line recorded, and walks back a line at each press', async () => {
    const script = replaying();
    await steppedBack();
    expect(timeline()).toContain(
      'Replay of welcome, ada@example.com. Forward goes to its next line.',
    );
    await waitFor(() => expect(marksOf('replay')).toEqual(['18']));
    await steppedBack();
    // One press passes the library's call and its return, which have no line of their own.
    await waitFor(() => expect(stepsAsked(script)).toEqual([lastStep, firstStop]));
    expect(document.body.textContent).not.toContain('This panel stopped working');
    await waitFor(() => expect(marksOf('replay')).toEqual(['17']));
  });

  it('walks forward a line at each press of Next line, and past the last line is left', async () => {
    const script = replaying();
    await steppedBack();
    await steppedBack();
    await waitFor(() => expect(stepsAsked(script)).toEqual([lastStep, firstStop]));
    await pressed(NEXT_LINE);
    await waitFor(() => expect(stepsAsked(script)).toEqual([lastStep, firstStop, lastStep]));
    expect(timeline()).toContain('Replay');
    await pressed(NEXT_LINE);
    await waitFor(() => expect(timeline()).not.toContain('Replay'));
    expect(screen.getByRole('button', { name: forward })).toBeDefined();
  });

  it('is left by Play, which plays', async () => {
    const script = replaying();
    await steppedBack();
    press(play);
    expect(timeline()).not.toContain('Replay');
    expect(script.sentOf('play')).toHaveLength(1);
  });

  it('is left by selecting something else', async () => {
    replaying();
    await steppedBack();
    fireEvent.click(screen.getByRole('button', { name: 'Everything' }));
    fireEvent.click(
      screen
        .getAllByRole('button', { pressed: false })
        .find(({ textContent }) => textContent?.startsWith('requestLeave 1not saved')) ??
        document.body,
    );
    expect(timeline()).not.toContain('Replay of welcome');
  });
});

describe('a replay, entered and left', () => {
  it('pauses a program that plays as it is entered, and only then', async () => {
    const script = replaying();
    await steppedBack();
    expect(script.sentOf('pause')).toHaveLength(1);
    await steppedBack();
    await waitFor(() => expect(stepsAsked(script)).toEqual([lastStep, firstStop]));
    await pressed(NEXT_LINE);
    await waitFor(() => expect(stepsAsked(script)).toEqual([lastStep, firstStop, lastStep]));
    expect(script.sentOf('pause')).toHaveLength(1);
  });

  it('pauses nothing where the run is over', async () => {
    const script = replaying();
    script.tell(...ended.finished);
    act(() => script.view.select({ context: 'welcome' }));
    await steppedBack();
    expect(script.sentOf('pause')).toEqual([]);
  });

  it('is left by choosing a context in the header', async () => {
    replaying();
    await steppedBack();
    fireEvent.change(screen.getByRole('combobox', { name: 'Context' }), { target: { value: '0' } });
    expect(timeline()).not.toContain('Replay of');
  });

  it("is left by a selection made from a plug-in's panel", async () => {
    const script = replaying(() => Promise.resolve({ default: Selecting } as PanelModule<never>));
    await steppedBack();
    press(outboxTab);
    fireEvent.click(await screen.findByRole('button', { name: SELECT_MAIN }));
    expect(script.view.get().selection).toEqual({ start: 'main' });
    expect(timeline()).not.toContain('Replay of');
  });
});

describe('a replay of a record that dropped its earlier steps', () => {
  it('counts the steps no longer kept, says so at the first one kept, and goes no further back', async () => {
    const script = replaying();
    script.tell({
      kind: 'record',
      stream: 'context:welcome',
      first: 3,
      last: lastStep,
      dropped: true,
    });
    await steppedBack();
    expect(document.body.textContent).toContain(`Replay, step ${lastStep + 1} of ${lastStep + 1}`);
    expect(document.body.textContent).not.toContain('Earlier steps are no longer kept');
    // No line is kept before the last one: Back leads nowhere.
    await waitFor(() => expect(script.sentOf('steps').at(-1)).toMatchObject({ from: 3, to: 3 }));
    expect(button(back)).toHaveProperty('disabled', true);
    expect(stepsAsked(script)).toEqual([lastStep]);
  });
});
