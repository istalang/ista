/**
 * @vitest-environment happy-dom
 *
 * A plug-in's panel in the frame: its module loaded for its tab's count before it is ever
 * mounted, loaded again when its file changed, and its failures kept its own.
 */

import type { PanelSession } from '@istalang/ista/playground';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { LoadPanel, PanelModule } from '../../kit/panel.ts';
import { scripted } from '../../kit/scripted.test-kit.ts';
import { ended, waiting } from '../../panels/testing/leave.test-kit.ts';
import { Frame } from '../frame.tsx';
import { Broken, type Mail, NewerOutbox, Outbox } from './outbox.test-kit.tsx';

afterEach(cleanup);

const SENT = 'sent to';
const NEWER = 'the newer outbox';

const counted = (session: PanelSession<Mail>) => ({
  count: session.state?.sent.length ?? 0,
  elsewhere: 0,
  attention: false,
});

const outbox: PanelModule<PanelSession<Mail>> = { default: Outbox, report: counted };

/** A loader giving `modules` in turn, the last for good, and the attempts asked of it. */
function loading(...modules: readonly (PanelModule<never> | Error)[]) {
  const asked: string[] = [];
  const loadPanel: LoadPanel = (id, attempt) => {
    asked.push(`${id}@${attempt}`);
    const module = modules[Math.min(asked.length, modules.length) - 1];
    return module === undefined || module instanceof Error
      ? Promise.reject(module)
      : Promise.resolve(module);
  };
  return { asked, loadPanel };
}

function framed(loadPanel: LoadPanel, events = waiting) {
  const script = scripted();
  render(<Frame loadPanel={loadPanel} source={{ read: script.read }} view={script.view} />);
  script.tell(...events);
  return script;
}

const tab = () =>
  within(screen.getByRole('navigation', { name: 'Panels' })).getByRole('button', {
    name: (name) => name.startsWith('Outbox'),
  });
const text = () => document.body.textContent ?? '';
const stop = /^Stop: /u;
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

/** The words a tab begins with, before what it counts. */
const tabTitles = ['Start', 'Debugger', 'Logs', 'Calls', 'To answer', 'Clock', 'Source', 'Outbox'];

describe('the tabs of the frame', () => {
  it("stand in the order a run is read in, the plug-ins after the frame's own", async () => {
    const { loadPanel } = loading(outbox as PanelModule<never>);
    framed(loadPanel);
    await waitFor(() => expect(tab()).toBeDefined());
    const tabs = within(screen.getByRole('navigation', { name: 'Panels' })).getAllByRole('button');
    const names = tabs.map((button) => button.textContent ?? '');
    expect(names).toHaveLength(tabTitles.length);
    for (const [at, title] of tabTitles.entries()) {
      expect(names[at]?.startsWith(title), `${names[at]} at ${at}`).toBe(true);
    }
  });
});

describe("a plug-in's panel in the frame", () => {
  it('counts on its tab without being mounted, by the key of its stand-in and its id', async () => {
    const { asked, loadPanel } = loading(outbox as PanelModule<never>);
    framed(loadPanel);
    await waitFor(() => expect(tab().textContent).toBe('Outbox1'));
    expect(asked).toEqual(['mail/outbox@0']);
    expect(text()).not.toContain(SENT);
    expect(screen.queryByRole('article', { name: 'Outbox' })).toBeNull();
  });

  it('is drawn under a head saying whose it is, over the state of its stand-in', async () => {
    const { loadPanel } = loading(outbox as PanelModule<never>);
    framed(loadPanel);
    fireEvent.click(tab());
    await waitFor(() => expect(text()).toContain(`${SENT} ada@example.com`));
    expect(screen.getByRole('article', { name: 'Outbox' }).textContent).toContain(
      'From acme-mail 1.2.0.',
    );
  });

  it('is loaded again when its file changed, the one in use staying until then', async () => {
    const { asked, loadPanel } = loading(outbox as PanelModule<never>, { default: NewerOutbox });
    const script = framed(loadPanel);
    fireEvent.click(tab());
    await waitFor(() => expect(text()).toContain(SENT));
    script.tell({ kind: 'panel', panel: 'mail/outbox', attempt: 1 });
    await waitFor(() => expect(text()).toContain(NEWER));
    expect(asked).toEqual(['mail/outbox@0', 'mail/outbox@1']);
  });
});

describe("a plug-in's panel that fails", () => {
  it('says it could not be loaded, on its tab and in its place, and is loaded again when asked', async () => {
    const { asked, loadPanel } = loading(new Error('no such file'), outbox as PanelModule<never>);
    framed(loadPanel);
    await waitFor(() => expect(tab().textContent).toBe('OutboxError'));
    fireEvent.click(tab());
    expect(text()).toContain('This panel could not be loaded');
    expect(text()).toContain('no such file');
    press('Reload this panel');
    await waitFor(() => expect(text()).toContain(SENT));
    expect(asked).toEqual(['mail/outbox@0', 'mail/outbox@1']);
  });

  it('keeps a panel that throws its own failure: the rest of the page goes on', async () => {
    const { loadPanel } = loading({ default: Broken }, outbox as PanelModule<never>);
    const script = framed(loadPanel);
    await waitFor(() => expect(tab()).toBeDefined());
    fireEvent.click(tab());
    await waitFor(() => expect(text()).toContain('This panel stopped working'));
    expect(text()).toContain('the outbox is torn');
    expect(screen.getByRole('article', { name: 'Debugger' }).textContent).toContain('2 awaiting');
    press(stop);
    expect(script.sentOf('stop')).toHaveLength(1);
    press('Reload this panel');
    await waitFor(() => expect(text()).toContain(SENT));
  });

  it('shows what it last held once the run is over, none of it out of reach', async () => {
    const { loadPanel } = loading(outbox as PanelModule<never>);
    framed(loadPanel, ended.stopped);
    fireEvent.click(tab());
    await waitFor(() => expect(text()).toContain(SENT));
    const panel = screen.getByRole('article', { name: 'Outbox' });
    expect(panel.textContent).toContain('Stopped');
    // Still scrolled and its views chosen: what it sends is the session's to refuse, not the frame's.
    expect(panel.querySelector('[inert]')).toBeNull();
  });
});
