/**
 * @vitest-environment happy-dom
 *
 * The call stack of a job a context delegated, as the debugger lists it: its frames end at what
 * it was delegated, and the last row is the line of its `delegate` (docs/arch/playground.md, The
 * run).
 */

import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { waiting } from '../testing/leave.test-kit.ts';
import { site } from '../testing/leave-history.test-kit.ts';
import { paneled } from '../testing/paneled.test-kit.ts';
import { Debugger } from './debugger.tsx';

afterEach(cleanup);

const delegateRow = /^welcome.*delegated here.*main\.ista:21$/u;
const job = { context: 'welcome', number: 0, attempt: 0 };
const stream = 'job:0:0:welcome';
const inJob = '/pkg/main.send';
/** The line the job stands on, and that of its `delegate`. */
const lines = { stood: 30, delegate: 21 };

describe('the call stack of a job', () => {
  it('ends at the line of its `delegate`, which leads there', async () => {
    const { view } = paneled(
      { default: Debugger },
      [
        ...waiting,
        {
          kind: 'job',
          ...job,
          by: 'requestLeave#1',
          delegatedAt: site(lines.delegate),
          state: 'running',
          waits: [],
        },
        { kind: 'record', stream, first: 0, last: 2, authorsFrom: 0, othersFrom: 0 },
      ],
      {
        answered: ({ kind }) =>
          kind === 'variables'
            ? {
                result: {
                  step: 2,
                  stack: [
                    { frame: 1, function: inJob, site: site(lines.stood, inJob), variables: [] },
                  ],
                },
              }
            : undefined,
      },
    );
    act(() => view.select({ job }));
    await waitFor(() => expect(document.body.textContent).toContain('sendmain.ista:30'));
    fireEvent.click(screen.getByRole('button', { name: delegateRow }));
    expect(view.get().source).toMatchObject({ module: '/pkg/main', line: lines.delegate });
  });
});
