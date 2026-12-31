/**
 * @vitest-environment happy-dom
 *
 * The question before a page with unsaved files is left (leaving-asked.ts).
 */

import { stored } from '@istalang/ista/playground';
import { describe, expect, it } from 'vitest';
import { leavingAsked } from './leaving-asked.ts';

/** Whether leaving the page now is asked about first. */
function isAskedOnLeaving(): boolean {
  const leaving = new Event('beforeunload', { cancelable: true });
  globalThis.dispatchEvent(leaving);
  return leaving.defaultPrevented;
}

describe('leaving a page that edits files', () => {
  it('is asked about first while a file is unsaved, and only then', () => {
    const unsaved = stored<ReadonlySet<string>>(new Set());
    const stop = leavingAsked(unsaved);
    expect(isAskedOnLeaving()).toBe(false);
    unsaved.set(new Set(['main.ista']));
    expect(isAskedOnLeaving()).toBe(true);
    unsaved.set(new Set());
    expect(isAskedOnLeaving()).toBe(false);
    unsaved.set(new Set(['main.ista']));
    stop();
    expect(isAskedOnLeaving()).toBe(false);
  });
});
