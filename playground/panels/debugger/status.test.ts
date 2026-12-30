/**
 * What the debugger says of a run a failure ended (status.ts): what failed by its name, and of the
 * contexts only what the list beneath it says of each.
 */

import type { EventBody, EventOf, Site } from '@istalang/ista/playground';
import { describe, expect, it } from 'vitest';
import { scripted } from '../../kit/scripted.test-kit.ts';
import { contextFailed, ended } from '../testing/leave.test-kit.ts';
import { statusOf } from './status.ts';

/** What is said of a run left by `events`. */
function said(...events: readonly EventBody[]): string {
  const { view, tell } = scripted();
  tell(...events);
  const at = { looked: undefined, hasEditor: true, now: 0, intoLibraries: false };
  return statusOf(view.get(), at).message ?? '';
}

const lastOf = (events: readonly EventBody[]) => events.slice(-1);
const KEPT = 'last save';

describe('a run a failure ended', () => {
  it('says the contexts are at their last save where they are', () => {
    expect(said(...ended.panicked)).toContain('Each context is at its last save.');
    expect(said(...ended.crashed)).toContain('Each context is at its last save.');
  });

  it('names the context that failed, and says nothing of a save where none is left', () => {
    const words = said(...contextFailed, ...lastOf(ended.panicked));
    expect(words).toContain('welcome, ada@example.com failed.');
    expect(words).not.toContain(KEPT);
  });

  it('names the function that panicked, and whose run it ended', () => {
    const start = ended.panicked.find(
      (event): event is EventOf<'start'> => event.kind === 'start' && event.state === 'failed',
    );
    const site: Site = {
      function: '/pkg/main.bad',
      module: '/pkg/main',
      line: 4,
      column: 3,
      whose: 'author',
    };
    const error = { message: 'index 4 is out of range', trace: [{ kind: 'frame', site }] } as const;
    const words = said(
      ...ended.panicked.slice(0, -1),
      ...(start === undefined ? [] : [{ ...start, error }]),
      ...lastOf(ended.panicked),
    );
    expect(words).toContain('bad panicked, called by requestLeave 1: index 4 is out of range.');
  });
});
