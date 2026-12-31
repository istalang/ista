/**
 * @vitest-environment happy-dom
 *
 * Calls over a scripted session: every call under the module that answers it, with what was
 * asked, what came back and who answered, in each state of the run.
 */

import type { EventOf } from '@istalang/ista/playground';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ended, held, ready, waiting } from '../testing/leave.test-kit.ts';
import { site } from '../testing/leave-history.test-kit.ts';
import { paneled } from '../testing/paneled.test-kit.ts';
import { Calls } from './calls.tsx';
import { callsReport } from './calls-made.ts';

afterEach(cleanup);

const panel = { default: Calls, report: callsReport };
const text = () => document.body.textContent ?? '';
const oneMore = /1 more calls? in other contexts/u;

describe('Calls', () => {
  it('has none before anything ran', () => {
    const { report } = paneled(panel, ready);
    expect(text()).toContain('No calls yet');
    expect(report()?.count).toBe(0);
  });

  it('groups the calls by the module that answers them, a package by its name', () => {
    const { report } = paneled(panel, waiting);
    expect(text().indexOf('acme-mail 1.2.0')).toBeGreaterThan(-1);
    expect(text().indexOf('pkg/hr')).toBeGreaterThan(text().indexOf('acme-mail 1.2.0'));
    expect(text()).toContain('("ada@example.com", "Welcome")  →  ()');
    expect(text()).toContain('Stand-in: mail');
    expect(report()).toEqual({ count: 2, elsewhere: 0, attention: false });
  });

  it('counts under a start what its contexts called too, and under a context only its own', () => {
    const { report, view } = paneled(panel, waiting);
    view.select({ start: 'requestLeave#1' });
    expect(report()).toEqual({ count: 2, elsewhere: 0, attention: false });
    view.select({ context: 'welcome' });
    expect(report()).toEqual({ count: 1, elsewhere: 1, attention: false });
  });

  it('leads from a call nothing answers to where it is answered', () => {
    const { view } = paneled(panel, waiting);
    fireEvent.click(screen.getByRole('button', { name: 'Open in To answer' }));
    expect(view.get().opened).toEqual({ panel: 'answer', item: 1 });
  });

  it('says an answer is held while paused', () => {
    paneled(panel, held);
    expect(text()).toContain('Answered, held');
    expect(text()).toContain('→  Ok("ok")');
  });

  it.each([
    ['finished', 'You', '→  Err("too long")'],
    ['crashed', 'Crashed', '→  crashed: the office is closed'],
    ['panicked', 'Never answered', '(Leave{days: 3, reason: "rest"})'],
  ] as const)('after the run %s keeps each call as it ended', (how, who, outcome) => {
    paneled(panel, ended[how]);
    expect(text()).toContain(who);
    expect(text()).toContain(outcome);
    expect(screen.queryByRole('button', { name: 'Open in To answer' })).toBeNull();
  });

  it('goes to the line that made a call, and selects what made it', () => {
    const { view } = paneled(panel, waiting);
    fireEvent.click(screen.getByRole('button', { name: 'main.ista:17' }));
    expect(view.get().source).toMatchObject({ module: '/pkg/main', line: 17 });
    fireEvent.click(screen.getByRole('button', { name: 'welcome, ada@example.com' }));
    expect(view.get().selection).toEqual({ context: 'welcome' });
  });
});

/** A call the mail stand-in answered, as it described it. */
const described = (
  call: number,
  words: NonNullable<EventOf<'call'>['words']>,
): EventOf<'call'> => ({
  kind: 'call',
  call,
  order: call,
  state: 'done',
  toAnswer: false,
  key: '/pkg/mail.deliver(String)',
  waits: false,
  arguments: '["deliver \\"Welcome\\""]',
  outcome: { kind: 'value', json: 'null' },
  asked: 0,
  askedWhere: { before: 0 },
  answered: 0,
  answerer: { kind: 'standIn', host: '/pkg/mail', standIn: 'mail' },
  host: '/pkg/mail',
  by: { context: 'welcome' },
  site: undefined,
  authorSite: undefined,
  words,
});

/** The line of a library every one of its calls is made at. */
const inLibrary = {
  function: '/lib/orm/connections.perform',
  module: '/lib/orm/connections',
  line: 38,
  column: 5,
  whose: 'library',
} as const;

/** Calls past the ones the leave program made (leave.test-kit.ts). */
const another = 7;
const oneMoreStill = 8;

describe('Calls, made inside a library', () => {
  const made = described(another, {});
  const led = 23;

  it("goes to the person's own line that led to the call, not to the library's", () => {
    const { view } = paneled(panel, [
      ...ready,
      { ...made, site: inLibrary, authorSite: site(led) },
    ]);
    expect(text()).not.toContain('connections');
    fireEvent.click(screen.getByRole('button', { name: 'main.ista:23' }));
    expect(view.get().source).toMatchObject({ module: '/pkg/main', line: 23 });
  });

  it("goes to the library's line where no line of the person's led to it", () => {
    paneled(panel, [...ready, { ...made, site: inLibrary }]);
    expect(text()).toContain('connections:38');
  });
});

describe('Calls, as a stand-in described them', () => {
  const delivery = { title: 'deliver "Welcome"', result: '1 note sent', noun: 'parcel' };

  it('leaves its plumbing out of the list and of the count', () => {
    const { report } = paneled(panel, [...waiting, described(another, { listed: 'nowhere' })]);
    expect(report()?.count).toBe(2);
    expect(text()).not.toContain('deliver');
  });

  it('writes a titled call by its title and what it gave, never its arguments again', () => {
    paneled(panel, [...waiting, described(another, delivery)]);
    expect(text()).toContain('deliver "Welcome"');
    expect(text()).toContain('1 note sent');
    expect(text()).not.toContain('\\"Welcome\\"');
  });

  it('counts a group in its stand-in noun only where every call of it has that noun', () => {
    paneled(panel, [...waiting, described(another, delivery)]);
    expect(text()).toContain('2 calls');
    cleanup();
    paneled(panel, [described(another, delivery), described(oneMoreStill, delivery)]);
    expect(text()).toContain('2 parcels');
  });

  it('leads to the panel of its stand-in that shows the call', () => {
    const { view } = paneled(panel, [
      ...waiting,
      described(another, { ...delivery, panel: 'outbox' }),
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'See in Outbox' }));
    expect(view.get().opened).toEqual({ panel: 'mail/outbox', item: another });
  });

  it('names a module of no package by its path, without a bundle scheme', () => {
    paneled(panel, [
      ...waiting,
      {
        ...described(another, {}),
        host: 'site:/hosts/mail.ts',
        answerer: { kind: 'service', host: 'site:/hosts/mail.ts' },
      },
    ]);
    expect(text()).toContain('hosts/mail.ts');
    expect(text()).not.toContain('site:');
  });
});

describe('Calls, by what is selected', () => {
  it('says how many calls the selection leaves out, and shows everything when asked', () => {
    const { view } = paneled(panel, waiting);
    expect(text()).not.toContain('in other contexts');
    act(() => view.select({ context: 'welcome' }));
    expect(text()).toMatch(oneMore);
    expect(text()).not.toContain('(Leave{days: 3, reason: "rest"})');
    fireEvent.click(screen.getByRole('button', { name: 'Show everything' }));
    expect(view.get().selection).toBeUndefined();
    expect(text()).toContain('(Leave{days: 3, reason: "rest"})');
  });
});
