/**
 * @vitest-environment happy-dom
 *
 * The debugger of a place whose steps its record dropped: a step keeps its number, so one the
 * record passed and holds no stack of is gone, where one it has not reached is still to come
 * (the final test of the page, B7: both were said "not recorded yet").
 */

import { act, cleanup, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ended } from '../testing/leave.test-kit.ts';
import { paneled } from '../testing/paneled.test-kit.ts';
import { Debugger } from './debugger.tsx';

afterEach(cleanup);

const panel = { default: Debugger };
const text = () => document.body.textContent ?? '';

describe('the debugger, of a place its record holds no stack of', () => {
  it('says its steps are gone where the record passed it', async () => {
    const { view } = paneled(
      panel,
      [
        ...ended.panicked,
        {
          kind: 'record',
          stream: 'start:requestLeave#1',
          first: 6,
          last: 9,
          authorsFrom: 6,
          othersFrom: 0,
        },
      ],
      // The record holds no stack of the step asked for: the session refuses it.
      { answered: ({ kind }) => (kind === 'variables' ? { refused: 'No such step.' } : undefined) },
    );
    act(() => view.select({ start: 'requestLeave#1' }));
    // While its stack is asked nothing is known to be gone: a page read then must not say so.
    expect(text()).not.toContain('Earlier steps are no longer kept');
    await waitFor(() => expect(text()).toContain('Earlier steps are no longer kept'));
    expect(text()).not.toContain('Nothing is recorded of it yet');
  });
});
