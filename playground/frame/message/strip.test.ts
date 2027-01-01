/**
 * The message under the header (strip.ts), by what refuses every start: each is said with why
 * and what to do, whichever it is, since Run can only say that it cannot be pressed.
 */

import type { EventBody } from '@istalang/ista/playground';
import { describe, expect, it } from 'vitest';
import { scripted } from '../../kit/scripted.test-kit.ts';
import { startRefusal } from '../start-refusal.ts';
import { stripOf } from './strip.ts';

const own = { resetAsked: false, note: undefined };

/** The view of a run nothing started, refused as `refused` says. */
function refusedBy(refused: { unanswered: readonly string[]; refusals: readonly string[] }) {
  const script = scripted();
  const run: EventBody = {
    kind: 'run',
    run: 0,
    life: 'none',
    paused: false,
    build: undefined,
    refused,
  };
  script.tell(run);
  return script.view.get();
}

describe('the message of a program nothing can start', () => {
  it('says why an extern nothing answers refuses every start, with nothing to press', () => {
    const viewed = refusedBy({ unanswered: ['/pkg/main.rate'], refusals: [] });
    const refusal = startRefusal(viewed);
    expect(refusal?.kind).toBe('unanswered');
    expect(stripOf(viewed, own)).toEqual({ tone: 'fail', words: refusal?.why, actions: [] });
  });

  it('says what the stand-ins said as they failed, to try again or copy', () => {
    const viewed = refusedBy({ unanswered: [], refusals: ['The service is down.'] });
    const strip = stripOf(viewed, own);
    expect(strip).toMatchObject({ tone: 'fail', copied: 'The service is down.' });
    expect(strip?.words).toBe(startRefusal(viewed)?.why);
    expect(strip?.actions.map(({ does }) => does)).toEqual(['tryAgain', 'copy']);
  });

  it('says nothing where nothing refuses', () => {
    expect(stripOf(refusedBy({ unanswered: [], refusals: [] }), own)).toBeUndefined();
  });
});
