/**
 * @vitest-environment happy-dom
 *
 * Calls over a scripted session: the calls answered, with what was asked, what came back and who
 * answered, in each state of the run, and what its two sections count. To answer is
 * to-answer.test.tsx's.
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
/** A section's head: a button reading its mark, its title, its count. */
const head = (title: string) =>
  screen.getByRole('button', { name: (name) => name.startsWith(title) });

describe('Calls', () => {
  it('has none before anything ran', () => {
    const { report } = paneled(panel, ready);
    expect(text()).toContain('No calls yet');
    expect(report()?.count).toBe(0);
  });

  it('lists what was answered apart from what waits for the person, each counted', () => {
    const { report } = paneled(panel, waiting);
    expect(text()).toContain('("ada@example.com", "Welcome")  →  ()');
    expect(text()).toContain('Stand-in: mail');
    expect(head('To answer').textContent).toBe('▾To answer1');
    expect(head('Answered').textContent).toBe('▾Answered1');
    expect(report()).toEqual({ count: 1, elsewhere: 0, attention: true });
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
  });

  it('goes to the line that made a call, and selects what made it', () => {
    const { view } = paneled(panel, waiting);
    fireEvent.click(screen.getByRole('button', { name: 'main.ista:17' }));
    expect(view.get().source).toMatchObject({ module: '/pkg/main', line: 17 });
    fireEvent.click(screen.getByRole('button', { name: 'welcome, ada@example.com' }));
    expect(view.get().selection).toEqual({ context: 'welcome' });
  });
});

describe('Calls, by what a stand-in says of a call', () => {
  /** The call the mail stand-in answered, told again with its stand-in's `words` of it. */
  const mailedAs = (words: NonNullable<EventOf<'call'>['words']>): EventOf<'call'> => {
    const mailed = waiting.find(
      (event): event is EventOf<'call'> => event.kind === 'call' && event.toAnswer === false,
    );
    if (mailed === undefined) {
      throw new Error('The run that waits made a call a stand-in answered.');
    }
    return { ...mailed, words };
  };

  it('says a call failed that its stand-in says did, whoever answered it', () => {
    paneled(panel, [...waiting, mailedAs({ failed: true })]);
    expect(text()).toContain('Stand-in: mail, failed');
  });

  it('says where the calls are that are lines of Logs, and counts none of them', () => {
    const { report } = paneled(panel, [
      ...waiting,
      mailedAs({ listed: 'logs', noun: 'statement' }),
    ]);
    expect(head('Answered').textContent).toBe('▾Answered0');
    expect(text()).not.toContain('No calls yet');
    expect(text()).toContain('None listed here: one statement is a line of Logs');
    expect(report()?.count).toBe(1);
  });
});

describe('Calls, by what is folded', () => {
  it('folds a section, which keeps its count', () => {
    paneled(panel, waiting);
    fireEvent.click(head('Answered'));
    expect(head('Answered').textContent).toBe('▸Answered1');
    expect(text()).not.toContain('Stand-in: mail');
  });

  it('unfolds the section holding the call it is opened at, until it is folded again', () => {
    const { view } = paneled(panel, waiting);
    fireEvent.click(head('To answer'));
    fireEvent.click(head('Answered'));
    expect(screen.queryAllByRole('listitem')).toEqual([]);
    act(() => view.open('calls', 1));
    expect(head('To answer').textContent).toBe('▾To answer1');
    expect(head('Answered').textContent).toBe('▸Answered1');
    expect(screen.getByRole('listitem').getAttribute('aria-current')).toBe('true');
    fireEvent.click(head('To answer'));
    expect(head('To answer').textContent).toBe('▸To answer1');
    act(() => view.open('calls', 1));
    expect(head('To answer').textContent).toBe('▾To answer1');
  });

  it('keeps Answered folded when a call opened in To answer is answered', () => {
    const { view, tell } = paneled(panel, waiting);
    fireEvent.click(head('Answered'));
    act(() => view.open('calls', 1));
    tell(...held);
    expect(head('Answered').textContent).toBe('▸Answered2');
  });

  it('keeps To answer folded when the call it was opened at is answered', () => {
    const { view, tell } = paneled(panel, waiting);
    act(() => view.open('calls', 1));
    fireEvent.click(head('To answer'));
    tell(...held);
    expect(head('To answer').textContent).toBe('▸To answer0');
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

/** A call past the ones the leave program made (leave.test-kit.ts). */
const another = 7;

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

  it('leaves its plumbing out of the list and of its count', () => {
    paneled(panel, [...waiting, described(another, { listed: 'nowhere' })]);
    expect(head('Answered').textContent).toBe('▾Answered1');
    expect(text()).not.toContain('deliver');
  });

  it('writes a titled call by its title and what it gave, never its arguments again', () => {
    paneled(panel, [...waiting, described(another, delivery)]);
    expect(text()).toContain('deliver "Welcome"');
    expect(text()).toContain('1 note sent');
    expect(text()).not.toContain('\\"Welcome\\"');
  });

  it('leads to the panel of its stand-in that shows the call', () => {
    const { view } = paneled(panel, [
      ...waiting,
      described(another, { ...delivery, panel: 'outbox' }),
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'See in Outbox' }));
    expect(view.get().opened).toEqual({ panel: 'mail/outbox', item: another });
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
