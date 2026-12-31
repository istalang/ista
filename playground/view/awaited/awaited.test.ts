/** What a future held in a variable is said to hold, in the run's words (the canvas, Words). */

import { runThere } from '@istalang/ista/playground';
import { describe, expect, it } from 'vitest';
import { scripted } from '../../kit/scripted.test-kit.ts';
import { dayAndTime, yearOf } from '../../kit/words/times.ts';
import { ended, held, waiting } from '../../panels/testing/leave.test-kit.ts';
import { timerDue } from '../../panels/testing/leave-history.test-kit.ts';
import { futureWords } from './awaited.ts';

function viewedOf(events: typeof waiting) {
  const script = scripted();
  script.tell(...events);
  return script.view.get();
}

describe('a future held in a variable', () => {
  it('says no answer yet of a call still open, and answered once it is', () => {
    expect(futureWords(viewedOf(waiting))({ kind: 'call', call: 1 })).toBe('no answer yet');
    // An answer the pace still holds has not reached the program: only one let through has.
    expect(futureWords(viewedOf(held))({ kind: 'call', call: 1 })).toBe('no answer yet');
    expect(futureWords(viewedOf(ended.finished))({ kind: 'call', call: 1 })).toBe('answered');
  });

  it('says of a place looked back at how it stood there, whatever came since', () => {
    const viewed = viewedOf(ended.finished);
    const run = viewed.run?.run ?? 0;
    const asked = viewed.moments.findIndex((moment) => moment?.what.kind === 'awaited');
    const calls = new Map(
      [...viewed.calls].map(([number, call]) => {
        const later = { before: viewed.moments.length };
        return [number, { ...call, endedWhere: later, answeredWhere: later }];
      }),
    );
    const there = runThere({ ...viewed, calls, position: { run, moment: asked } });
    expect(futureWords(there)({ kind: 'call', call: 1 })).toBe('no answer yet');
    expect(futureWords(there)({ kind: 'instance', instance: 'welcome' })).toBe(
      'context welcome, no answer yet',
    );
  });

  it('says when a timer is due', () => {
    // The year of the session's clock goes without saying.
    expect(futureWords(viewedOf(waiting))({ kind: 'timer', timer: 1, until: timerDue })).toBe(
      `timer, due ${dayAndTime(timerDue, yearOf(timerDue))}`,
    );
  });

  it('says which context, and that it gave no answer yet', () => {
    expect(futureWords(viewedOf(waiting))({ kind: 'instance', instance: 'welcome' })).toBe(
      'context welcome, no answer yet',
    );
  });

  it('claims nothing of a future the record does not say what it is of', () => {
    expect(futureWords(viewedOf(waiting))(undefined)).toBe('a future');
  });
});
