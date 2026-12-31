/**
 * @vitest-environment happy-dom
 *
 * The frame over a scripted session, in each state the canvas draws: what its header, its one
 * message, its tabs and its timeline say, and what a press sends.
 */

import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  builds,
  busy,
  contextFailed,
  contextReturned,
  dueHeld,
  ended,
  held,
  leftToPerson,
  mainRunning,
  ready,
  refused,
  waiting,
} from '../panels/testing/leave.test-kit.ts';
import { keys } from '../panels/testing/leave-interface.test-kit.ts';
import { editedSource } from './code/edited-source.test-kit.ts';
import type { FrameSource } from './frame.tsx';
import {
  bottomTab,
  button,
  framed,
  icon,
  message,
  openPanels,
  sectionHead,
  showSide,
  timeline,
} from './framed.test-kit.tsx';

// Which side panel is open is kept by the browser: each test begins as a first visit does.
beforeEach(() => localStorage.clear());
afterEach(cleanup);

const play = /^Play/u;
const pause = /^Pause: /u;
const over = /^Step over/u;
const stop = /^Stop: /u;
const heldAnswer = /An answer, held/u;
const timerToCome = /Timer due .* Move to it/u;
const requestTrack = /^requestLeave 1, not saved, /u;
const welcomeTrack = /^welcome.*, (?:awaiting|returned)$/u;
const heldTimer = /held/iu;
const EXAMPLE = 'Leave requests';

const web: FrameSource = editedSource(undefined, { examples: <span>{EXAMPLE}</span> });

/** The kinds of the commands sent that do something, what the page reads by itself left out. */
const done = ({ sent }: Pick<ReturnType<typeof framed>, 'sent'>) =>
  sent.flatMap(({ kind }) => (reads.has(kind) ? [] : [kind]));
const reads: ReadonlySet<string> = new Set(['places', 'built']);

describe('the frame, before a first start', () => {
  it('waits for the first build, with Run main there and nothing to run', () => {
    framed([builds.compiling]);
    expect(document.body.textContent).toContain('Compiling build 1');
    expect(button('Run main')).toHaveProperty('disabled', true);
    expect(button(play)).toHaveProperty('disabled', true);
  });

  it('says it is checking the code while the first build is made, and no errors only once one said so', () => {
    framed([builds.compiling], web);
    expect(document.body.textContent).toContain('Checking…');
    expect(document.body.textContent).not.toContain('No errors');
    cleanup();
    framed(ready, web);
    expect(document.body.textContent).toContain('No errors');
  });

  it('keeps Run main there, disabled, while no build has worked', () => {
    framed([builds.neverWorked]);
    expect(button('Run main')).toHaveProperty('disabled', true);
  });

  it('says a pace set before a first start, its own controls waiting for a run', () => {
    const script = framed(ready);
    expect(button(play)).toHaveProperty('disabled', true);
    expect(button(over)).toHaveProperty('disabled', true);
    expect(timeline().textContent).toContain('Nothing is running.');
    script.tell({ kind: 'run', run: 1, life: 'none', paused: true, build: 1 });
    expect(timeline().textContent).toContain(
      'Nothing is running. The next run starts paused, until you step or play.',
    );
  });
});

describe('the frame, by how the build stands', () => {
  it('names the project by its package, never by the hash of a build', () => {
    framed(ready);
    expect(screen.getByRole('banner').textContent).toContain('leave-desk');
  });

  it('says a stand-in leaves the next to the person, where the clock waits for it', () => {
    framed(leftToPerson);
    expect(timeline().textContent).toContain(
      'Waiting for you: mail leaves the next to you. The clock stays here until then.',
    );
  });

  it('says no build has worked, and lists the errors where the page reads the files', () => {
    framed([builds.neverWorked]);
    expect(document.body.textContent).toContain('No build yet');
    expect(document.body.textContent).toContain('Unknown name `aprove`');
  });

  it('offers to run main once a build works', () => {
    const script = framed(ready);
    expect(document.body.textContent).toContain('Build 1, up to date');
    fireEvent.click(button('Run main'));
    expect(script.sentOf('start')).toEqual([
      { kind: 'start', function: keys.main, arguments: '[]' },
    ]);
  });

  it('says the code is behind while the latest build fails, the run going on', () => {
    framed([...waiting, builds.behind]);
    expect(message()).toContain('The code has one error. You are still using build 1');
  });

  it('offers the next build, switches to it, or stays and still offers it in the header', () => {
    const script = framed([...waiting, builds.offered]);
    expect(message()).toContain('Build 2 is ready. Switching starts clean');
    fireEvent.click(button('Stay on build 1'));
    expect(message()).not.toContain('Build 2 is ready');
    fireEvent.click(button('Switch to build 2'));
    expect(script.sentOf('takeBuild')).toHaveLength(1);
  });
});

describe('the frame, by how the run stands', () => {
  it('says what the run waits for, and counts it where its panel stands with the panel unmounted', () => {
    framed(waiting);
    expect(openPanels()).toEqual(['Files', 'Timeline']);
    expect(icon('Calls').textContent).toBe('2');
    expect(bottomTab('Logs').textContent).toBe('Logs2');
    showSide('Calls');
    expect(sectionHead('To answer').textContent).toContain('To answer1');
    expect(screen.getByRole('region', { name: 'Timeline' }).textContent).toContain(
      'Waiting for you: approve. The clock stays here until then.',
    );
  });

  it('counts what the selection covers, and marks what it leaves out', () => {
    const script = framed(waiting);
    act(() => script.view.select({ context: 'welcome' }));
    expect(icon('Calls').textContent).toBe('1');
    showSide('Calls');
    expect(sectionHead('To answer').textContent).toContain('To answer•');
  });

  it('paused, says what is next, and a step goes from the context that ran last', () => {
    const script = framed(held);
    expect(screen.getByRole('region', { name: 'Timeline' }).textContent).toContain(
      'Next is the answer to approve for requestLeave 1',
    );
    fireEvent.click(button(over));
    expect(script.sentOf('stepTo')).toMatchObject([
      { way: 'over', of: { start: 'requestLeave#1' }, libraries: false },
    ]);
    expect(script.sentOf('step')).toEqual([]);
  });
});

describe('the frame, by what holds the run up', () => {
  it('says a line runs with no await, plays nothing, and can still stop it', () => {
    const script = framed(busy);
    expect(timeline().textContent).toContain('Time stands still while a line runs.');
    // Nothing can be paced while a line runs: the pace's control is off, Stop is not.
    expect(button(pause)).toHaveProperty('disabled', true);
    fireEvent.click(button(stop));
    expect(script.sentOf('stop')).toHaveLength(1);
  });

  it('paused past a timer, says it is next, and a press on its held mark lets it through', () => {
    const script = framed(dueHeld);
    expect(timeline().textContent).toContain('Next is the timer for welcome');
    fireEvent.click(within(timeline()).getByRole('button', { name: heldTimer }));
    expect(script.sentOf('step')).toHaveLength(1);
    expect(script.sentOf('clock')).toEqual([]);
  });

  it('goes on while a context that panicked on its own is drawn as failed', () => {
    framed(contextFailed);
    expect(button(stop)).toHaveProperty('disabled', false);
    expect(timeline().textContent).not.toContain('The next start begins clean.');
    expect(showSide('Debugger').textContent).toContain('welcomefailed');
  });

  it('does not run main again from the header while it runs: Start does, and says it begins clean', () => {
    framed(mainRunning);
    expect(button('Run main')).toHaveProperty('disabled', true);
    const start = showSide('Start');
    expect(start.textContent).toContain('It is already running. Running it again begins clean.');
    expect(within(start).getByRole('button', { name: 'Run main' })).toHaveProperty(
      'disabled',
      false,
    );
  });

  it('hides what returned from the timeline and the tree, when asked', () => {
    framed(contextReturned);
    const tracksOf = (name: RegExp) => within(timeline()).queryAllByRole('button', { name });
    expect(tracksOf(welcomeTrack)).not.toEqual([]);
    fireEvent.click(button('Hide returned'));
    expect(tracksOf(welcomeTrack)).toEqual([]);
    expect(showSide('Debugger').textContent).not.toContain('welcome');
    expect(tracksOf(requestTrack)).not.toEqual([]);
  });
});

describe('the frame, by a press on the timeline', () => {
  it('lets the next in order through at a press on a held mark, and says which went', async () => {
    const script = framed(held);
    fireEvent.click(button(heldAnswer));
    expect(script.sentOf('step')).toHaveLength(1);
    await waitFor(() =>
      expect(message()).toContain(
        'Let through the answer to approve for requestLeave 1, the next in order.',
      ),
    );
  });

  it('moves the clock to a timer at a press on its mark', () => {
    const script = framed(waiting);
    fireEvent.click(button(timerToCome));
    expect(script.sentOf('clock')).toEqual([
      { kind: 'clock', move: { timer: { of: { context: 'welcome' }, at: expect.any(Number) } } },
    ]);
  });
});

describe('the frame, by what a press does to the run', () => {
  it('plays and pauses, and stops', () => {
    const script = framed(waiting);
    fireEvent.click(button(pause));
    fireEvent.click(button(stop));
    expect(done(script)).toEqual(['pause', 'stop']);
  });

  it.each(Object.entries(ended))(
    'over as %s: nothing is played, and the next start begins clean',
    (_how, events) => {
      framed(events);
      expect(button(play)).toHaveProperty('disabled', true);
      expect(button(stop)).toHaveProperty('disabled', true);
      expect(screen.getByRole('region', { name: 'Timeline' }).textContent).toContain(
        'The next start begins clean.',
      );
    },
  );

  it('says a refused start started nothing, which stand-in failed, and tries again', () => {
    const script = framed(refused);
    expect(message()).toContain(
      'The stand-in mail failed to start: no outbox. Nothing was started: a program never runs with a stand-in missing.',
    );
    expect(button('Run main')).toHaveProperty('disabled', true);
    fireEvent.click(button('Try again'));
    expect(script.sentOf('tryAgain')).toHaveLength(1);
  });

  it('asks before a reset, and then stops and starts clean', async () => {
    const script = framed(waiting);
    fireEvent.click(button('Reset…'));
    expect(message()).toContain('Reset stops the program and empties every panel.');
    fireEvent.click(button('Keep it'));
    expect(done(script)).toEqual([]);
    fireEvent.click(button('Reset…'));
    fireEvent.click(button('Reset everything'));
    await waitFor(() => expect(done(script)).toEqual(['stop', 'tryAgain']));
  });

  it('says a refusal in its one message', async () => {
    framed(waiting, undefined, undefined, () => ({ refused: 'Nothing is running' }));
    fireEvent.click(button(stop));
    await waitFor(() => expect(message()).toContain('Nothing is running'));
  });

  it('says once that ista was restarted', () => {
    const script = framed(waiting);
    script.restart();
    expect(message()).toContain('the playground was restarted. This is a fresh session.');
  });
});

describe('the frame, while its session is out of reach', () => {
  it('says the session is lost, takes nothing but Try now, and says once it is back', () => {
    const script = framed(waiting);
    script.lose();
    expect(message()).toContain('Lost the connection to ista on this computer. Trying again.');
    for (const part of [
      screen.getByRole('main'),
      screen.getByRole('region', { name: 'Timeline' }).parentElement,
      screen.getByRole('banner').parentElement,
    ]) {
      expect(part?.hasAttribute('inert')).toBe(true);
    }
    fireEvent.click(screen.getByRole('button', { name: 'Try now' }));
    expect(script.retries()).toBe(1);
    script.resume();
    expect(message()).toContain('Connected again.');
    expect(message()).not.toContain('Lost the connection');
    expect(screen.getByRole('main').hasAttribute('inert')).toBe(false);
    // The run it held is still there: the same session went on.
    expect(script.view.get().starts.size).toBeGreaterThan(0);
  });
});

describe('the frame, before a server of another version', () => {
  it('says to load the page again, which trying again would not cure', () => {
    const script = framed(waiting);
    script.lose('otherVersion');
    expect(message()).toContain('This page is of another version than ista on this computer.');
    expect(message()).not.toContain('Trying again');
    expect(screen.queryByRole('button', { name: 'Try now' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Load the page again' })).toBeDefined();
  });
});

describe('the frame, by what is selected and open', () => {
  it('selects a context from its track, the header offering no choice of one', () => {
    const script = framed(waiting);
    expect(screen.queryByRole('combobox', { name: 'Context' })).toBeNull();
    fireEvent.click(
      within(screen.getByRole('region', { name: 'Timeline' })).getByRole('button', {
        name: requestTrack,
      }),
    );
    expect(script.view.get().selection).toEqual({ start: 'requestLeave#1' });
  });

  it('shows one side panel at a time, the open one shut by its own icon', () => {
    framed(waiting);
    expect(icon('Files').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(icon('Debugger'));
    expect(openPanels()).toEqual(['Debugger', 'Clock', 'Timeline']);
    expect(icon('Files').getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(icon('Debugger'));
    expect(openPanels()).toEqual(['Timeline']);
  });

  it('with an editor shows it in the main area, beside the side panel', () => {
    framed(waiting, web);
    expect(screen.getByRole('textbox', { name: 'Editor' })).toBeDefined();
    expect(document.body.textContent).toContain(EXAMPLE);
    expect(openPanels()).toEqual(['Files', 'Timeline']);
    fireEvent.click(bottomTab('Logs'));
    expect(openPanels()).toEqual(['Files', 'Logs']);
  });
});

describe('the frame, by what its panels ask', () => {
  it('opens the panel another asks for wherever it stands, and none for a line gone to', () => {
    const script = framed(waiting);
    act(() => script.view.open('answer', 1));
    // A section under Calls: its side panel is opened, the section unfolded.
    expect(openPanels()).toEqual(['Calls', 'To answer', 'Timeline']);
    fireEvent.click(sectionHead('To answer'));
    expect(openPanels()).toEqual(['Calls', 'Timeline']);
    act(() => script.view.open('answer', 1));
    expect(openPanels()).toEqual(['Calls', 'To answer', 'Timeline']);
    act(() => script.view.open('logs'));
    expect(openPanels()).toEqual(['Calls', 'To answer', 'Logs']);
    act(() =>
      script.view.openSource({
        module: '/pkg/main',
        line: 17,
        column: 3,
      }),
    );
    expect(openPanels()).toEqual(['Calls', 'To answer', 'Logs']);
  });

  it('switches the theme', () => {
    framed(ready);
    fireEvent.click(button('Light'));
    expect(document.querySelector('[data-ista-frame]')?.getAttribute('data-theme')).toBe('light');
  });
});
