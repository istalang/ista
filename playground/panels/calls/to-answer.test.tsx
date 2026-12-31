/**
 * @vitest-environment happy-dom
 *
 * To answer, the first section of Calls, over a scripted session: the calls left for the person
 * in each state of the run, what the panel's icon counts of them, and the three ways to answer
 * one.
 */

import { failureOf, successOf } from '@istalang/ista/playground';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ended, held, mailLeft, ready, waiting } from '../testing/leave.test-kit.ts';
import { paneled } from '../testing/paneled.test-kit.ts';
import { Calls } from './calls.tsx';
import { callsReport } from './calls-made.ts';

afterEach(cleanup);

const panel = { default: Calls, report: callsReport };
const text = () => document.body.textContent;
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const choose = (name: string) => fireEvent.click(screen.getByRole('radio', { name }));
const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const valueField = /^value/u;
const errorField = /^error/u;
const messageField = /message/iu;

describe('To answer, by how the run stands', () => {
  it('has nothing before anything ran', () => {
    const { report } = paneled(panel, ready);
    expect(text()).toContain('Nothing to answer');
    expect(report()).toEqual({ count: 0, elsewhere: 0, attention: false });
  });

  it('lists a call nothing answers, as Ista writes what it passed, and asks for attention', () => {
    const { report } = paneled(panel, waiting);
    expect(text()).toContain('approve');
    expect(text()).toContain('(Leave{days: 3, reason: "rest"})');
    expect(report()).toEqual({ count: 1, elsewhere: 0, attention: true });
  });

  it('marks the call another panel opened it at', () => {
    const { view } = paneled(panel, waiting);
    const first = () => screen.getAllByRole('listitem')[0]?.getAttribute('aria-current');
    expect(first()).toBeNull();
    act(() => view.open('calls', 1));
    expect(first()).toBe('true');
  });

  it('no longer lists a call whose answer is held', () => {
    const { report } = paneled(panel, held);
    expect(text()).toContain('Nothing to answer');
    expect(report()?.count).toBe(0);
  });

  it('after the run ended still lists what was never answered, read only, without asking for attention', () => {
    const { report } = paneled(panel, ended.panicked);
    expect(text()).toContain('Never answered');
    expect(screen.queryByRole('button', { name: 'Send answer' })).toBeNull();
    expect(report()).toEqual({ count: 1, elsewhere: 0, attention: false });
  });

  it('counts apart what the selection leaves out', () => {
    const { report, view } = paneled(panel, waiting);
    view.select({ context: 'welcome' });
    expect(report()).toEqual({ count: 0, elsewhere: 1, attention: false });
  });
});

describe('To answer, by the way a call is answered', () => {
  it('has the form of a call alone at once, with no word of what its field already says', () => {
    paneled(panel, waiting);
    expect(screen.getByRole('button', { name: 'Send answer' })).toBeTruthy();
    expect(text()).not.toContain('Returns');
  });

  it('answers with a value of the type the call returns', () => {
    const { sentOf } = paneled(panel, waiting);
    type(valueField, 'granted');
    press('Send answer');
    expect(sentOf('answer')).toEqual([
      {
        kind: 'answer',
        call: 1,
        outcome: { kind: 'value', json: JSON.stringify(successOf('granted')) },
      },
    ]);
  });

  it('fails as the program expects, with the error its result holds', () => {
    const { sentOf } = paneled(panel, waiting);
    choose('Fail as expected');
    type(errorField, 'too long');
    press('Send the failure');
    expect(sentOf('answer')).toEqual([
      {
        kind: 'answer',
        call: 1,
        outcome: { kind: 'value', json: JSON.stringify(failureOf('too long')) },
      },
    ]);
  });

  it('crashes the call with a message', () => {
    const { sentOf } = paneled(panel, waiting);
    choose('Crash');
    type(messageField, 'the office is closed');
    fireEvent.click(
      screen.getAllByRole('button').find(({ textContent }) => textContent?.startsWith('Crash')) ??
        document.body,
    );
    expect(sentOf('answer')).toEqual([
      { kind: 'answer', call: 1, outcome: { kind: 'crash', message: 'the office is closed' } },
    ]);
  });

  it('answers one call at a time, the oldest first, and keeps what was typed of another', () => {
    const { sentOf } = paneled(panel, mailLeft);
    type(valueField, 'half');
    press('Answer');
    expect(screen.getAllByRole('radio').map(({ textContent }) => textContent)).toEqual([
      'Answer',
      'Crash',
    ]);
    press('Answer');
    expect(screen.getByLabelText(valueField)).toHaveProperty('value', 'half');
    expect(sentOf('answer')).toEqual([]);
  });
});

describe('To answer, of a call its stand-in titled', () => {
  it('says what was passed beside the title: it is what the person answers', () => {
    const titled = mailLeft.map((event) =>
      event.kind === 'call' && event.call === 3
        ? { ...event, words: { title: 'Mail to ada@example.com' } }
        : event,
    );
    const { view } = paneled(panel, titled);
    act(() => view.select({ context: 'welcome' }));
    expect(text()).toContain('Mail to ada@example.com');
    expect(text()).toContain('("ada@example.com", "Welcome")');
  });
});

describe('To answer, by the type a call returns', () => {
  it('offers no expected failure where the call returns no Result, and answers with its value', () => {
    const { sentOf, view } = paneled(panel, mailLeft);
    act(() => view.select({ context: 'welcome' }));
    expect(screen.getAllByRole('radio').map(({ textContent }) => textContent)).toEqual([
      'Answer',
      'Crash',
    ]);
    press('Send answer');
    expect(sentOf('answer')).toEqual([
      { kind: 'answer', call: 3, outcome: { kind: 'value', json: 'null' } },
    ]);
  });
});
