/**
 * @vitest-environment happy-dom
 *
 * Logs over a scripted session: what the code and the stand-ins wrote, by level and by text.
 */

import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ended, ready, waiting } from '../testing/leave.test-kit.ts';
import { paneled } from '../testing/paneled.test-kit.ts';
import { logsReport } from './lines-logged.ts';
import { Logs } from './logs.tsx';

afterEach(cleanup);

const panel = { default: Logs, report: logsReport };
const text = () => document.body.textContent ?? '';
const warn = /^Warn/u;

describe('Logs', () => {
  it('has nothing before anything ran', () => {
    const { report } = paneled(panel, ready);
    expect(text()).toContain('Nothing logged');
    expect(report()?.count).toBe(0);
  });

  it('lists each line with its fields and who wrote it, a stand-in too', () => {
    const { report } = paneled(panel, waiting);
    expect(text()).toContain('asked for approval');
    expect(text()).toContain('days=3');
    expect(text()).toContain('stand-in mail');
    expect(report()?.count).toBe(2);
  });

  it('shows one level, and the lines holding a text', () => {
    paneled(panel, waiting);
    fireEvent.click(screen.getByRole('radio', { name: warn }));
    expect(text()).not.toContain('asked for approval');
    expect(text()).toContain('mail is slow');
    fireEvent.change(screen.getByLabelText('Filter the lines'), {
      target: { value: 'nothing like it' },
    });
    expect(text()).not.toContain('mail is slow');
  });

  it("counts what the selection covers, a stand-in's line being of no context", () => {
    const { report, view } = paneled(panel, waiting);
    view.select({ context: 'welcome' });
    expect(report()).toMatchObject({ count: 0, elsewhere: 1 });
  });

  it('keeps the lines after the run ended', () => {
    paneled(panel, ended.finished);
    expect(text()).toContain('Ended');
    expect(text()).toContain('asked for approval');
  });
});
