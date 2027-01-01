/**
 * @vitest-environment happy-dom
 *
 * The timeline's one line once a run is over: why it is, in the failure's own words, a stopped
 * run told from a finished one, and what follows every end.
 */

import type { EventBody } from '@istalang/ista/playground';
import { cleanup, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ended, over, waiting } from '../../panels/testing/leave.test-kit.ts';
import { site, traceAt } from '../../panels/testing/leave-history.test-kit.ts';
import { lookedAt } from '../../view/history/position.ts';
import { looking, paceLine, timeline } from './looking.test-kit.tsx';
import { paceWords, stoodWords } from './pace-words.ts';

afterEach(cleanup);

/** How a run paused at the present begins its line: with what a step lets through. */
const whatIsNext = /^(?:Next is|Nothing to let through)/u;

const welcomeJob = { context: 'welcome', number: 0, attempt: 0 };
/** The line of the job's `delegate`, and the one that panicked in what it ran. */
const jobLines = { delegate: 21, panicked: 30 };

/** A job of `welcome` that panicked with no start serving it: the run is over as its panic. */
const jobPanicked: readonly EventBody[] = [
  ...waiting,
  {
    kind: 'job',
    ...welcomeJob,
    by: 'playground',
    delegatedAt: site(jobLines.delegate),
    state: 'failed',
    waits: [],
    error: { message: 'no such address', trace: traceAt('send', jobLines.panicked) },
  },
  over({ how: 'panicked', by: { job: welcomeJob }, message: 'no such address' }),
];

describe('the timeline, once the run is over', () => {
  it.each([
    ['stopped', ended.stopped, 'The program was stopped.'],
    ['finished', ended.finished, 'The program is over.'],
    ['a call crashed', ended.crashed, 'approve crashed: the office is closed.'],
    ['a start panicked', ended.panicked, 'requestLeave 1 panicked: index 4 is out of range.'],
    [
      'a job no start serves panicked',
      jobPanicked,
      'send panicked, called by welcome("ada@example.com"): no such address.',
    ],
    ['the runner failed', ended.failed, 'The runner failed: the runner was lost.'],
  ])('says why: %s', async (_how, events, why) => {
    const script = looking();
    script.tell(...events);
    await waitFor(() => expect(timeline()).toContain(`${why} The next start begins clean.`));
  });

  it('says, at the place a breakpoint stopped it, what became of the run since', async () => {
    const script = looking();
    const run = script.view.get().run?.run ?? -1;
    script.tell({ kind: 'hit', place: { moment: 1 }, hits: 1, missed: false, cutMove: undefined });
    script.view.look({ run, moment: 1 });
    await waitFor(() => expect(timeline()).toContain('At a breakpoint'));
    expect(timeline()).not.toContain('since');
    script.tell(...ended.stopped);
    await waitFor(() => expect(timeline()).toContain('The program was stopped since.'));
  });
});

describe('the line stood on, in words', () => {
  const viewed = () => looking().view.get();
  const ran = { context: 'welcome' } as const;
  const inEntry = 17;
  const inAnother = 9;

  it('is its line alone in the entry file, and its file too in another of the person', () => {
    const now = viewed();
    expect(stoodWords(now, ran, { at: site(inEntry), isRead: true })).toBe(
      'welcome("ada@example.com"), line 17',
    );
    const elsewhere = { ...site(inAnother), module: '/pkg/hr' };
    expect(stoodWords(now, ran, { at: elsewhere, isRead: true })).toBe(
      'welcome("ada@example.com"), hr.ista:9',
    );
  });

  it('says of a place with no line which it is: before the first, or a stop in code not shown', () => {
    const { view } = looking();
    const { moments, run } = view.get();
    const none = { at: undefined, isRead: true };
    const wordsAt = (moment: number) => {
      view.look({ run: run?.run ?? -1, moment });
      return stoodWords(view.get(), ran, none);
    };
    const began = moments.findIndex((moment) => moment.site === undefined);
    const stopped = moments.findIndex(
      (moment, at) => moment.site !== undefined && at < moments.length - 1,
    );
    expect(wordsAt(began)).toBe('welcome("ada@example.com"), before its first line');
    // A stop whose code stood somewhere, and no line to show it on: no shown line called it.
    expect(wordsAt(stopped)).toBe('welcome("ada@example.com"), in code not shown');
  });
});

describe('neighbouring places on one line', () => {
  it('are told apart: a stop by what it was, a step by its number', async () => {
    const script = looking();
    const run = script.view.get().run?.run ?? -1;
    script.view.look({ run, moment: 1 });
    await waitFor(() => expect(paceLine()).toBe('began'));
    script.view.look({ run, moment: 1, step: 0 });
    await waitFor(() => expect(paceLine()).toBe('step 1'));
  });

  it('says what a stop awaited by its name, as its mark does, never how that stands', () => {
    const script = looking();
    script.tell(...ended.finished);
    const viewed = script.view.get();
    const awaited = viewed.moments.find(
      (moment) =>
        moment?.what.kind === 'awaited' && moment.stood.waits.some(({ kind }) => kind !== 'timer'),
    );
    const there = {
      ...viewed,
      position: { run: viewed.run?.run ?? -1, moment: awaited?.moment ?? -1 },
    };
    // The place alone: whose it is and its line are the track's and the editor's to show.
    expect(paceWords(there, lookedAt(there))).toBe('awaiting approve');
  });

  it('says of a run paused at the present what is next, never the line selected', async () => {
    const script = looking();
    const { run } = script.view.get();
    script.tell({ ...run, paused: true } as EventBody);
    script.view.select({ context: 'welcome' });
    await waitFor(() => expect(paceLine()).toMatch(whatIsNext));
  });
});
