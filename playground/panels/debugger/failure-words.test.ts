/** A failure's message as a person reads it: each function of the program by the name its author wrote. */

import { describe, expect, it } from 'vitest';
import { leaveInterface } from '../testing/leave-interface.test-kit.ts';
import { failureWords } from './failure-words.ts';

describe("a failure's message", () => {
  it('names an extern and a start as written, where the runtime named each by its key', () => {
    expect(failureWords("The host's /pkg/mail.send rejected: x", leaveInterface)).toBe(
      "The host's send rejected: x",
    );
    expect(failureWords('/pkg/main.requestLeave gave up on /pkg/hr.approve', leaveInterface)).toBe(
      'requestLeave gave up on approve',
    );
  });

  it("leaves the program's own words as they are, a path that is no function's too", () => {
    expect(failureWords('no file at /pkg/mail.sender or /tmp/x.y', leaveInterface)).toBe(
      'no file at /pkg/mail.sender or /tmp/x.y',
    );
    expect(failureWords('no such address', undefined)).toBe('no such address');
  });
});
