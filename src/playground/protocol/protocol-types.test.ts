/**
 * What the protocol's types refuse (docs/work/playground/design-session.md, The wire): a shape a
 * page or a session would have to guard against is no value of them, so no reader guards.
 */

import { describe, expect, it } from 'vitest';
import type { Awaited } from './awaited.ts';
import type { MomentWhat } from './page-events.ts';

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

describe('what happened at a moment', () => {
  it('says nothing that how its stream stood says: what it awaits, why it failed', () => {
    // @ts-expect-error What it awaits is the waits it stood on.
    const awaited: MomentWhat = { kind: 'awaited', on: [] };
    // @ts-expect-error Why it failed is the error it stood with.
    const failed: MomentWhat = { kind: 'failed', message: 'no' };
    expect([awaited.kind, failed.kind]).toEqual(['awaited', 'failed']);
  });

  it('says what a call returned, which its stream need not stand by', () => {
    const returned: MomentWhat = { kind: 'returned', value: { kind: 'int', text: '10' } };
    expect(returned.kind).toBe('returned');
  });
});
