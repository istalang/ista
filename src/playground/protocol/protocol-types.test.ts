/**
 * What the protocol's types refuse (docs/work/playground/design-session.md, The wire): a shape a
 * page or a session would have to guard against is no value of them, so no reader guards.
 */

import { describe, expect, it } from 'vitest';
import type { Awaited } from './awaited.ts';

describe('what is awaited', () => {
  it('is no timer without the instant it is due and the id that tells it from another', () => {
    // @ts-expect-error A timer is due at an instant.
    const undated: Awaited = { kind: 'timer', timer: 1 };
    // @ts-expect-error Two timers of one instant are told apart by their ids.
    const unnamed: Awaited = { kind: 'timer', until: 9 };
    expect([undated.kind, unnamed.kind]).toEqual(['timer', 'timer']);
  });

  it('names a context only where it is one that is awaited', () => {
    // @ts-expect-error A call awaited is of no context.
    const onBoth: Awaited = { kind: 'call', call: 1, instance: 'leave-sara' };
    expect(onBoth.kind).toBe('call');
  });
});
