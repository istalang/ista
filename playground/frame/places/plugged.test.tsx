/**
 * @vitest-environment happy-dom
 *
 * A plug-in's panel in the frame: its module loaded for its count before it is ever mounted,
 * loaded again when its file changed, and its failures kept its own.
 */

import type { PanelSession } from '@istalang/ista/playground';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { LoadPanel, PanelModule } from '../../kit/panel.ts';
import { scripted } from '../../kit/scripted.test-kit.ts';
import { ended, waiting } from '../../panels/testing/leave.test-kit.ts';
import { diskSource } from '../code/edited-source.test-kit.ts';
import { Frame } from '../frame.tsx';
import { icon, showSide } from '../framed.test-kit.tsx';
import { Broken, type Mail, NewerOutbox, Outbox } from './outbox.test-kit.tsx';

beforeEach(() => localStorage.clear());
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
  render(<Frame loadPanel={loadPanel} source={diskSource(script.view)} view={script.view} />);
  script.tell(...events);
  return script;
}

const outboxIcon = () => icon('Outbox');
const text = () => document.body.textContent ?? '';
const stop = 'Stop';
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

describe('the icons of the frame', () => {
  it("stand in the order a run is read in, the plug-ins after the page's own", async () => {
    const { loadPanel } = loading(outbox as PanelModule<never>);
    framed(loadPanel);
    await waitFor(() => expect(outboxIcon()).toBeDefined());
    const icons = within(screen.getByRole('navigation', { name: 'Side panels' })).getAllByRole(
      'button',
    );
    expect(icons.map((each) => each.getAttribute('aria-label'))).toEqual([
      'Files',
      'Debugger',
      'Calls',
      'Outbox',
    ]);
  });
});

describe("a plug-in's panel in the frame", () => {
  it('counts on its icon without being mounted, by the key of its stand-in and its id', async () => {
    const { asked, loadPanel } = loading(outbox as PanelModule<never>);
    framed(loadPanel);
    await waitFor(() => expect(outboxIcon().textContent).toBe('1'));
    expect(asked).toEqual(['mail/outbox@0']);
    expect(text()).not.toContain(SENT);
    expect(screen.queryByRole('article', { name: 'Outbox' })).toBeNull();
  });

  it('is drawn where it says it stands, over the state of its stand-in', async () => {
    const { loadPanel } = loading(outbox as PanelModule<never>);
    framed(loadPanel);
    fireEvent.click(outboxIcon());
    await waitFor(() =>
      expect(screen.getByRole('article', { name: 'Outbox' }).textContent).toBe(
        `${SENT} ada@example.com`,
      ),
    );
    expect(screen.queryByRole('article', { name: 'Files' })).toBeNull();
  });

  it('is loaded again when its file changed, the one in use staying until then', async () => {
    const { asked, loadPanel } = loading(outbox as PanelModule<never>, { default: NewerOutbox });
    const script = framed(loadPanel);
    fireEvent.click(outboxIcon());
    await waitFor(() => expect(text()).toContain(SENT));
    script.tell({ kind: 'panel', panel: 'mail/outbox', attempt: 1 });
    await waitFor(() => expect(text()).toContain(NEWER));
    expect(asked).toEqual(['mail/outbox@0', 'mail/outbox@1']);
  });
});

describe("a plug-in's panel that fails", () => {
  it('says it could not be loaded, on its icon and in its place, and is loaded again when asked', async () => {
    const { asked, loadPanel } = loading(new Error('no such file'), outbox as PanelModule<never>);
    framed(loadPanel);
    await waitFor(() => expect(outboxIcon().textContent).toBe('!'));
    fireEvent.click(outboxIcon());
    expect(text()).toContain('This panel could not be loaded');
    expect(text()).toContain('no such file');
    press('Reload this panel');
    await waitFor(() => expect(text()).toContain(SENT));
    expect(asked).toEqual(['mail/outbox@0', 'mail/outbox@1']);
  });

  it('keeps a panel that throws its own failure: the rest of the page goes on', async () => {
    const { loadPanel } = loading({ default: Broken }, outbox as PanelModule<never>);
    const script = framed(loadPanel);
    await waitFor(() => expect(outboxIcon()).toBeDefined());
    fireEvent.click(outboxIcon());
    await waitFor(() => expect(text()).toContain('This panel stopped working'));
    expect(text()).toContain('the outbox is torn');
    expect(showSide('Debugger').textContent).toContain('Everything');
    fireEvent.click(outboxIcon());
    press(stop);
    expect(script.sentOf('stop')).toHaveLength(1);
    press('Reload this panel');
    await waitFor(() => expect(text()).toContain(SENT));
  });

  it('keeps a report that throws its own failure: said on its icon and in its place, the page going on', async () => {
    const torn: PanelModule<PanelSession<Mail>> = {
      default: Outbox,
      report: () => {
        throw new Error('the count is torn');
      },
    };
    const { loadPanel } = loading(torn as PanelModule<never>);
    const script = framed(loadPanel);
    await waitFor(() => expect(outboxIcon().textContent).toBe('!'));
    expect(showSide('Debugger').textContent).toContain('Everything');
    fireEvent.click(outboxIcon());
    expect(text()).toContain('This panel stopped working');
    expect(text()).toContain('the count is torn');
    press(stop);
    expect(script.sentOf('stop')).toHaveLength(1);
  });

  it('shows what it last held once the run is over, none of it out of reach', async () => {
    const { loadPanel } = loading(outbox as PanelModule<never>);
    framed(loadPanel, ended.stopped);
    fireEvent.click(outboxIcon());
    await waitFor(() => expect(text()).toContain(SENT));
    const panel = screen.getByRole('article', { name: 'Outbox' });
    // Still scrolled and its views chosen: what it sends is the session's to refuse, not the frame's.
    expect(panel.querySelector('[inert]')).toBeNull();
  });
});
