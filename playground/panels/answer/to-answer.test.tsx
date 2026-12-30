/**
 * @vitest-environment happy-dom
 *
 * To answer over a scripted session: the calls left for the person in each state of the run, and
 * the three ways to answer one.
 */

import { failureOf, successOf } from '@istalang/ista/playground';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ended, held, mailLeft, ready, waiting } from '../testing/leave.test-kit.ts';
import { paneled } from '../testing/paneled.test-kit.ts';
import { answerReport } from './answer-report.ts';
import { ToAnswer } from './to-answer.tsx';

afterEach(cleanup);

const panel = { default: ToAnswer, report: answerReport };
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

  it('says no call waits where the run had made none yet, never that another answers them', () => {
    paneled(
      panel,
      waiting.filter(({ kind }) => kind !== 'call'),
    );
    expect(text()).toContain('No call waits for an answer here.');
    expect(text()).not.toContain('stand-in');
  });

  it('lists a call nothing answers, as Ista writes what it passed, and asks for attention', () => {
    const { report } = paneled(panel, waiting);
    expect(text()).toContain('approve');
    expect(text()).toContain('(Leave{days: 3, reason: "rest"})');
    expect(report()).toEqual({ count: 1, elsewhere: 0, attention: true });
  });

  it('marks the call another panel opened it at', () => {
    const { view } = paneled(panel, waiting);
    expect(screen.getByRole('listitem').getAttribute('aria-current')).toBeNull();
    act(() => view.open('answer', 1));
    expect(screen.getByRole('listitem').getAttribute('aria-current')).toBe('true');
  });

  it('no longer lists a call whose answer is held', () => {
    const { report } = paneled(panel, held);
    expect(text()).toContain('Nothing to answer');
    expect(report()?.count).toBe(0);
  });

  it('after the run ended still lists what was never answered, read only, without asking for attention', () => {
    const { report } = paneled(panel, ended.panicked);
    expect(text()).toContain('Never answered');
    expect(screen.queryByRole('button', { name: 'Answer' })).toBeNull();
    expect(report()).toEqual({ count: 1, elsewhere: 0, attention: false });
  });

  it('counts apart what the selection leaves out', () => {
    const { report, view } = paneled(panel, waiting);
    view.select({ context: 'welcome' });
    expect(report()).toEqual({ count: 0, elsewhere: 1, attention: false });
  });
});

describe('To answer, by the way a call is answered', () => {
  it('says what the call returns as Ista writes it, a Result with both its sides', () => {
    paneled(panel, waiting);
    press('Answer');
    expect(text()).toContain('Returns Result<String, String>');
  });

  it('answers with a value of the type the call returns', () => {
    const { sentOf } = paneled(panel, waiting);
    press('Answer');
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
    press('Answer');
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
    press('Answer');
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

  it('leaves it waiting, and keeps what was typed for the next look', () => {
    const { sent } = paneled(panel, waiting);
    press('Answer');
    type(valueField, 'half');
    press('Leave it waiting');
    expect(sent).toEqual([]);
    press('Answer');
    expect(screen.getByLabelText(valueField)).toHaveProperty('value', 'half');
  });
});

describe('To answer, by the type a call returns', () => {
  it('offers no expected failure where the call returns no Result, and answers with its value', () => {
    const { sentOf, view } = paneled(panel, mailLeft);
    act(() => view.select({ context: 'welcome' }));
    press('Answer');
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
