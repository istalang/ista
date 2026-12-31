/**
 * @vitest-environment happy-dom
 *
 * The timeline's one line once a run is over: why it is, in the failure's own words, a stopped
 * run told from a finished one, and what follows every end.
 */

import { cleanup, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ended } from '../../panels/testing/leave.test-kit.ts';
import { looking, timeline } from './looking.test-kit.tsx';

afterEach(cleanup);

describe('the timeline, once the run is over', () => {
  it.each([
    ['stopped', ended.stopped, 'The program was stopped.'],
    ['finished', ended.finished, 'The program is over.'],
    ['a call crashed', ended.crashed, 'approve crashed: the office is closed.'],
    ['a start panicked', ended.panicked, 'requestLeave 1 panicked: index 4 is out of range.'],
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
