/**
 * @vitest-environment happy-dom
 *
 * A replay through the frame's timeline: the record of what is selected walked back and forward,
 * the debugger showing each step's values, and the two ways out of it.
 */

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { scripted } from '../../kit/scripted.test-kit.ts';
import { ended, waiting } from '../../panels/testing/leave.test-kit.ts';
import { Frame } from '../frame.tsx';

afterEach(cleanup);

function replaying() {
  const script = scripted();
  render(
    <Frame
      loadPanel={() => Promise.reject(new Error('none'))}
      source={{ read: script.read }}
      view={script.view}
    />,
  );
  script.tell(...waiting);
  act(() => script.view.select({ context: 'welcome' }));
  return script;
}

const lastStep = 4;
const back = /^Step back through welcome/u;
const forward = /^Forward/u;
const play = /^Play/u;
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const timeline = () => screen.getByRole('region', { name: 'Timeline' }).textContent ?? '';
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

  it('begins at the last step recorded, and walks back a step at a time', async () => {
    const script = replaying();
    press(back);
    expect(timeline()).toContain(
      'Replay of welcome("ada@example.com") · welcome. Forward goes to its next line.',
    );
    press(back);
    await waitFor(() => expect(stepsAsked(script)).toEqual([lastStep, lastStep - 1]));
    expect(script.sentOf('steps')).not.toEqual([]);
    expect(document.body.textContent).not.toContain('This panel stopped working');
    await waitFor(() => expect(marksOf('replay')).toEqual(['18']));
  });

  it('walks forward by Next line, and past the last step is left', () => {
    replaying();
    press(back);
    press(back);
    press('Next line');
    expect(timeline()).toContain('Replay');
    press('Next line');
    expect(timeline()).not.toContain('Replay');
    expect(screen.getByRole('button', { name: forward })).toBeDefined();
  });

  it('is left by Play, which plays', () => {
    const script = replaying();
    press(back);
    press(play);
    expect(timeline()).not.toContain('Replay');
    expect(script.sentOf('play')).toHaveLength(1);
  });

  it('is left by selecting something else', () => {
    replaying();
    press(back);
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
  it('pauses a program that plays as it is entered, and only then', () => {
    const script = replaying();
    press(back);
    expect(script.sentOf('pause')).toHaveLength(1);
    press(back);
    press('Next line');
    expect(script.sentOf('pause')).toHaveLength(1);
  });

  it('pauses nothing where the run is over', () => {
    const script = replaying();
    script.tell(...ended.finished);
    act(() => script.view.select({ context: 'welcome' }));
    press(back);
    expect(timeline()).toContain('Replay of');
    expect(script.sentOf('pause')).toEqual([]);
  });

  it('is left by choosing a context in the header', () => {
    replaying();
    press(back);
    fireEvent.change(screen.getByRole('combobox', { name: 'Context' }), { target: { value: '0' } });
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
    press(back);
    expect(document.body.textContent).toContain(`Replay, step ${lastStep + 1} of ${lastStep + 1}`);
    expect(document.body.textContent).not.toContain('Earlier steps are no longer kept');
    press(back);
    await waitFor(() => expect(stepsAsked(script)).toEqual([lastStep, lastStep - 1]));
    expect(document.body.textContent).toContain(`Replay, step ${lastStep} of ${lastStep + 1}`);
    expect(document.body.textContent).toContain('Earlier steps are no longer kept');
    expect(screen.getByRole('button', { name: back })).toHaveProperty('disabled', true);
  });
});
