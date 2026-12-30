/**
 * The frame's own panels at the place looked at, over one real run walked back line by line
 * (run-walked.test-kit.ts): each lists what had happened by the place and counts its tab of it,
 * and at the present all of it. What stood at a place is decided once (`runThere`, whose own test
 * holds the rules); this holds that every panel reads it, and reads nothing of now beside it.
 *
 * A real session runs in Node alone, so a panel is rendered to its markup here, with no page to
 * press: what it offers is read off the buttons it draws.
 */

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  asker,
  lines,
  main,
  ran,
  ranOn,
} from '../../src/playground/page/held/run-walked.test-kit.ts';
import { baseSessionOf } from '../view/base-session.ts';
import { builtIns } from './built-in.ts';
import { type BuiltInId, builtInIds } from './built-in-ids.ts';
import { Alone } from './testing/alone.test-kit.tsx';

type Walked = Awaited<ReturnType<typeof ran>>;
type Run = () => Promise<Walked>;
type Place = Parameters<Walked['lookAt']>[0];

const given = { read: undefined, say: () => undefined };
const tag = /<[^>]*>/gu;
const button = /<button\b[^>]*>(?<words>.*?)<\/button>/gu;

/** What the run wrote and asked, in all: `starting`, `asking`, `reminding`, `approved`; `approve`, `send`. */
const written = 4;
const asked = 2;
const ENDED = 'Ended';
/** The context asking for leave, as the tree names it: its function and first input. */
const LEAVE = 'leave, 3';

/** The run walked back, with what a panel shows and counts at a place. */
async function walked(running: Run = ran) {
  const run = await running();
  /** The panel `id` as it shows the run at `place`: its words, and what its tab counts. */
  const shown = (id: BuiltInId, place: Place) => {
    run.lookAt(place);
    // Looking at a place selects whose it is; everything is listed here, whoever did it.
    run.view.select(undefined);
    const { panel } = builtIns.find((builtIn) => builtIn.id === builtInIds[id]) ?? {};
    if (panel === undefined) {
      throw new Error(`No panel ${id}.`);
    }
    const markup = renderToStaticMarkup(
      createElement(Alone, { panel, id: builtInIds[id], view: run.view, ...given }),
    );
    return {
      text: markup.replaceAll(tag, ''),
      buttons: [...markup.matchAll(button)].map(({ groups }) =>
        (groups?.words ?? '').replaceAll(tag, ''),
      ),
      report: panel.report?.(baseSessionOf(run.view, builtInIds[id], given)),
      count: panel.report?.(baseSessionOf(run.view, builtInIds[id], given)).count,
    };
  };
  return { ...run, shown };
}

describe('Logs, at the place looked at', () => {
  it('has no line before the one that wrote it, and every line at the present', async () => {
    const { shown, lineOf } = await walked();
    expect(shown('logs', await lineOf(main, lines.starting)).count).toBe(0);
    const asking = shown('logs', await lineOf(asker, lines.asking));
    expect(asking.text).toContain('starting');
    expect(asking.text).not.toContain('asking');
    expect(asking.count).toBe(1);
    // The run was not over there: the panel's head says its end at the present alone.
    expect(asking.text).not.toContain(ENDED);
    const now = shown('logs', undefined);
    expect(now.text).toContain('approved');
    expect(now.count).toBe(written);
    expect(now.text).toContain(ENDED);
  });
});

describe('Calls, at the place looked at', () => {
  it('has no call before it was asked, the call open before it was answered, both at the present', async () => {
    const { shown, lineOf, first, reminder } = await walked();
    const before = shown('calls', await lineOf(asker, lines.asking));
    expect(before.text).toContain('No calls yet');
    expect(before.count).toBe(0);
    // The run is over now; there the call was open, and nobody had answered yet.
    const open = shown('calls', { moment: first(reminder, 'returned') });
    expect(open.text).toContain('approve');
    expect(open.text).toContain('Nobody yet');
    expect(open.text).not.toContain('Never answered');
    expect(open.count).toBe(1);
    const now = shown('calls', undefined);
    expect(now.text).toContain('You');
    expect(now.count).toBe(asked);
  });
});

describe('the Debugger, at the place looked at', () => {
  it('has no context in its tree before it began, and each at the present', async () => {
    const { shown, lineOf, reminderName } = await walked();
    const before = shown('debugger', await lineOf(main, lines.starting));
    expect(before.text).toContain('main');
    expect(before.text).not.toContain(LEAVE);
    const asking = shown('debugger', await lineOf(asker, lines.asking));
    expect(asking.text).toContain(LEAVE);
    expect(asking.text).not.toContain(reminderName);
    expect(shown('debugger', undefined).text).toContain(reminderName);
  });
});

describe('a call open at the place looked at and answered since', () => {
  it('is answered nowhere: Calls leads to no form, To answer draws none, its tab asks for nothing', async () => {
    const { shown, first } = await walked(ranOn);
    const place = { moment: first(asker, 'awaited') };
    const calls = shown('calls', place);
    expect(calls.text).toContain('Nobody yet');
    expect(calls.buttons).not.toContain('Open in To answer');
    const then = shown('answer', place);
    expect(then.count).toBe(1);
    expect(then.buttons).not.toContain('Answer');
    expect(then.report?.attention).toBe(false);
    // The mail waits now: it is answered at the present, from either panel.
    expect(shown('calls', undefined).buttons).toContain('Open in To answer');
    const now = shown('answer', undefined);
    expect(now.buttons).toContain('Answer');
    expect(now.report?.attention).toBe(true);
  });
});

describe('Clock, at the place looked at', () => {
  it('has the timer waiting then at the time of then, to be read and not moved', async () => {
    const { shown, first, reminder } = await walked();
    const waiting = shown('clock', { moment: first(reminder, 'awaited') });
    expect(waiting.count).toBe(1);
    expect(waiting.text).toContain('Due next');
    expect(waiting.text).not.toContain('Never went off');
    // What a panel does is done now: nothing moves the clock of a place gone by.
    expect(waiting.buttons).not.toContain('Move to it');
    expect(waiting.buttons).not.toContain('Move');
    expect(waiting.text).toContain('Looking back');
    expect(shown('clock', undefined).count).toBe(0);
  });
});

describe('To answer, at the place looked at', () => {
  it('lists the call open then with no form, and its answer only after it was given', async () => {
    const { shown, lineOf, first, reminder } = await walked();
    const open = shown('answer', { moment: first(reminder, 'returned') });
    expect(open.count).toBe(1);
    expect(open.text).toContain('Nobody yet');
    expect(open.text).not.toContain('Answered');
    expect(open.buttons).not.toContain('Answer');

    const answered = shown('answer', await lineOf(asker, lines.mailing));
    expect(answered.count).toBe(0);
    expect(answered.text).toContain('Answered');
    expect(answered.text).toContain('(3)  →  2');
    expect(answered.text).toContain('You');

    const now = shown('answer', undefined);
    expect(now.count).toBe(0);
    expect(now.text).toContain('(3)  →  2');
  });
});
