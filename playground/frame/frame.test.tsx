/**
 * @vitest-environment happy-dom
 *
 * The frame over a scripted session, in each state the canvas draws: what its header, its one
 * message, its tabs and its timeline say, and what a press sends.
 */

import type { EventBody } from '@istalang/ista/playground';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { LoadPanel } from '../kit/panel.ts';
import { scripted } from '../kit/scripted.test-kit.ts';
import {
  builds,
  ended,
  held,
  keys,
  ready,
  refused,
  waiting,
} from '../panels/testing/leave.test-kit.ts';
import { Frame, type FrameSource } from './frame.tsx';

afterEach(cleanup);

const play = /^Play/u;
const pause = /^Pause: /u;
const forward = /^Forward/u;
const heldAnswer = /An answer, held/u;
const timerToCome = /Timer due .* Move to it/u;
const requestTrack = /^requestLeave 1.*not saved$/u;
const EXAMPLE = 'Leave requests';

const noPanels: LoadPanel = () => Promise.reject(new Error('no panel is listed'));
const local: FrameSource = { read: () => Promise.resolve({ text: '', spans: [] }) };
const web: FrameSource = {
  editor: <textarea aria-label="Editor" />,
  examples: <span>{EXAMPLE}</span>,
};

function framed(events: readonly EventBody[], source = local, loadPanel = noPanels) {
  const script = scripted();
  render(<Frame loadPanel={loadPanel} source={source} view={script.view} />);
  script.tell(...events);
  return script;
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const tab = (title: string) =>
  within(screen.getByRole('navigation', { name: 'Panels' })).getByRole('button', {
    name: (name) => name.startsWith(title),
  });
const openPanels = () =>
  screen.getAllByRole('article').map((panel) => panel.getAttribute('aria-label'));
const message = () =>
  screen
    .queryAllByRole('status')
    .map(({ textContent }) => textContent)
    .join(' | ');

describe('the frame, by how the build stands', () => {
  it('waits for the first build, with nothing to run', () => {
    framed([builds.compiling]);
    expect(document.body.textContent).toContain('Compiling build 1');
    expect(screen.queryByRole('button', { name: 'Run main' })).toBeNull();
    expect(button(play)).toHaveProperty('disabled', true);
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
  it('says what the run waits for, and counts it on its tab with the panel unmounted', () => {
    framed(waiting);
    expect(openPanels()).toEqual(['Debugger', 'Calls']);
    expect(tab('To answer').textContent).toBe('To answer1');
    expect(tab('Calls').textContent).toBe('Calls2');
    expect(tab('Logs').textContent).toBe('Logs2');
    expect(screen.getByRole('region', { name: 'Timeline' }).textContent).toContain(
      'Waiting for you: approve. The clock stays here until then.',
    );
  });

  it('counts what the selection covers, and marks what it leaves out', () => {
    const script = framed(waiting);
    act(() => script.view.select({ context: 'welcome' }));
    expect(tab('To answer').textContent).toBe('To answer•');
    expect(tab('Calls').textContent).toBe('Calls1');
  });

  it('paused, says what Forward lets through, and lets it through', () => {
    const script = framed(held);
    expect(screen.getByRole('region', { name: 'Timeline' }).textContent).toContain(
      'Forward lets through the answer to approve for requestLeave 1',
    );
    fireEvent.click(button(forward));
    expect(script.sentOf('step')).toHaveLength(1);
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
    fireEvent.click(button('Stop the program'));
    expect(script.sent.map(({ kind }) => kind)).toEqual(['pause', 'stop']);
  });

  it.each(Object.entries(ended))(
    'over as %s: nothing is played, and the next start begins clean',
    (_how, events) => {
      framed(events);
      expect(button(play)).toHaveProperty('disabled', true);
      expect(button('Stop the program')).toHaveProperty('disabled', true);
      expect(screen.getByRole('region', { name: 'Timeline' }).textContent).toContain(
        'The next start begins clean.',
      );
    },
  );

  it('says a refused start started nothing, which stand-in failed, and tries again', () => {
    const script = framed(refused);
    expect(message()).toContain(
      'The stand-in mail failed to start: no outbox. Nothing was started.',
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
    expect(script.sent).toEqual([]);
    fireEvent.click(button('Reset…'));
    fireEvent.click(button('Reset everything'));
    await waitFor(() => expect(script.sent.map(({ kind }) => kind)).toEqual(['stop', 'tryAgain']));
  });

  it('says a refusal in its one message', async () => {
    const script = scripted(() => ({ refused: 'Nothing is running' }));
    render(<Frame loadPanel={noPanels} source={local} view={script.view} />);
    script.tell(...waiting);
    fireEvent.click(button('Stop the program'));
    await waitFor(() => expect(message()).toContain('Nothing is running'));
  });

  it('says once that ista was restarted', () => {
    const script = framed(waiting);
    script.restart();
    expect(message()).toContain('the playground was restarted. This is a fresh session.');
  });
});

describe('the frame, by what is selected and open', () => {
  it('selects a context from the header, and from its track', () => {
    const script = framed(waiting);
    fireEvent.change(screen.getByRole('combobox', { name: 'Context' }), { target: { value: '1' } });
    expect(script.view.get().selection).toEqual({ context: 'welcome' });
    fireEvent.click(
      within(screen.getByRole('region', { name: 'Timeline' })).getByRole('button', {
        name: requestTrack,
      }),
    );
    expect(script.view.get().selection).toEqual({ start: 'requestLeave#1' });
  });

  it('locally shows two panels, the one opened taking the place of the older', () => {
    framed(waiting);
    fireEvent.click(tab('Clock'));
    expect(openPanels()).toEqual(['Clock', 'Debugger']);
    expect(tab('Clock').getAttribute('aria-pressed')).toBe('true');
    expect(tab('Calls').getAttribute('aria-pressed')).toBe('false');
  });

  it('with an editor shows it beside one panel, and no panel of the source', () => {
    framed(waiting, web);
    expect(screen.getByRole('textbox', { name: 'Editor' })).toBeDefined();
    expect(document.body.textContent).toContain(EXAMPLE);
    expect(openPanels()).toEqual(['Debugger']);
    expect(screen.queryByRole('button', { name: 'Source' })).toBeNull();
    fireEvent.click(tab('Logs'));
    expect(openPanels()).toEqual(['Logs']);
  });
});

describe('the frame, by what its panels ask and list', () => {
  it('opens the panel another asks for, and the source a line link goes to', () => {
    const script = framed(waiting);
    fireEvent.click(tab('Clock'));
    act(() => script.view.open('answer', 1));
    expect(openPanels()).toContain('To answer');
    act(() =>
      script.view.openSource({
        function: '/pkg/main.welcome',
        module: '/pkg/main',
        line: 17,
        column: 3,
      }),
    );
    expect(openPanels()).toContain('Source');
  });

  it('groups the tabs: its own, then each package', () => {
    framed(waiting);
    const groups = [
      ...screen.getByRole('navigation', { name: 'Panels' }).querySelectorAll('div > div'),
    ].map(({ textContent }) => textContent);
    expect(groups).toEqual(['Playground', 'acme-mail']);
  });

  it('switches the theme', () => {
    framed(ready);
    fireEvent.click(button('Light'));
    expect(document.querySelector('[data-ista-frame]')?.getAttribute('data-theme')).toBe('light');
  });
});
