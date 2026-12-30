/**
 * @vitest-environment happy-dom
 *
 * A failure as the debugger says it: in the status and in why it failed, in the person's names.
 */

import { act, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { contextError, contextFailed } from '../testing/leave.test-kit.ts';
import { paneled } from '../testing/paneled.test-kit.ts';
import { Debugger } from './debugger.tsx';

afterEach(cleanup);

const panel = { default: Debugger };
const text = () => document.body.textContent ?? '';

describe("the debugger, by a failure the runtime named a function's key in", () => {
  it('says it with the function its author wrote, in the status and in why it failed', () => {
    const error = { ...contextError, message: "The host's /pkg/mail.send rejected: x" };
    const told = contextFailed.map((event) =>
      event.kind === 'context' && event.error !== undefined ? { ...event, error } : event,
    );
    const { view } = paneled(panel, told);
    act(() => view.select({ context: 'welcome' }));
    expect(text()).toContain("FailedThe host's send rejected: x");
    expect(text()).toContain("Why it failedThe host's send rejected: x");
    expect(text()).not.toContain('/pkg/mail.send rejected');
  });
});
