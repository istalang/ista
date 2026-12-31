/**
 * What a host is told of the calls into an instance: those the program or its host made, each
 * begun and returned, and how many still run; never an invocation the runtime made for itself.
 *
 * A call into an instance holds what its call gave until it is answered (§16, §17.1): any invocation
 * but the root lets go of it once told, while the root's answer keeps it to finish the instance with.
 */

import { describe, expect, it } from 'vitest';
import type { RunTables } from '../../../definition/run/run-tables.ts';
import { addHolders, holdersOf } from '../../../definition/values/builders.ts';
import { valueSemanticsOf } from '../../../definition/values/equality.ts';
import type { Value } from '../../../definition/values/values.ts';
import { unlimitedFuel } from '../executions/fuel.test-kit.ts';
import { Lifetimes } from '../holders/lifetimes/index.ts';
import { Future } from '../objects/future.ts';
import type { RunObject } from '../objects/run-object.ts';
import { Instance } from './instances.ts';
import { type Invocation, Invocations } from './invocations.ts';
import { SegmentTold } from './segment-told.ts';

/** No program: nothing here asks whose code a function is. */
const noTables: RunTables = {
  modules: [],
  types: [],
  functions: [],
  starts: [],
  purpose: { kind: 'program' },
};

/** Invocations of a context over lifetimes that dispose nothing. */
function told() {
  const lifetimes = new Lifetimes(() => [], valueSemanticsOf([]), unlimitedFuel.spend);
  const segment = new SegmentTold(noTables, () => undefined);
  const invocations = new Invocations(new Instance('c', true), lifetimes, segment);
  /** An invocation made as `bookkeeping` says, with the future its call runs as. */
  const running = (id: number, bookkeeping?: Invocation['bookkeeping']) => {
    const future = new Future(id);
    addHolders(future, 1);
    const invocation: Invocation = {
      answer: () => undefined,
      root: false,
      hears: () => true,
      ...(bookkeeping === undefined ? {} : { bookkeeping }),
    };
    return { future, invocation };
  };
  /** Settles `future`, as its call returning does. */
  const returns = (future: Future) => {
    future.settled = true;
    future.value = 1n;
    for (const listener of future.listeners.splice(0)) {
      listener(1n);
    }
  };
  return { invocations, segment, running, returns };
}

describe('what the calls into an instance did', () => {
  it('tells a call begun and returned, open between the two', () => {
    const { invocations, segment, running, returns } = told();
    const { future, invocation } = running(1);
    segment.began(invocation, 7);
    invocations.attach(future, invocation);
    expect(segment.calls).toEqual([{ kind: 'began', function: 7 }]);
    expect(invocations.open).toBe(1);
    returns(future);
    expect(segment.calls.map(({ kind }) => kind)).toEqual(['began', 'returned']);
    expect(invocations.open).toBe(0);
  });

  it.each(['jobLoop', 'heldCall'] as const)(
    "tells nothing of the runtime's own, a %s's: no return with no call begun",
    (bookkeeping) => {
      const { invocations, segment, running, returns } = told();
      const { future, invocation } = running(1, bookkeeping);
      segment.began(invocation, 7);
      invocations.attach(future, invocation);
      expect(invocations.open).toBe(0);
      returns(future);
      expect(segment.calls).toEqual([]);
    },
  );

  it('counts a call withdrawn as open no more, with no return told', () => {
    const { invocations, segment, running } = told();
    const { future, invocation } = running(1);
    segment.began(invocation, 7);
    invocations.attach(future, invocation);
    invocations.withdraw(invocation);
    expect(invocations.open).toBe(0);
    expect(segment.calls.map(({ kind }) => kind)).toEqual(['began']);
  });

  it('tells the return of a call read back running, begun in the run before', () => {
    const { invocations, segment, running, returns } = told();
    const { future, invocation } = running(1);
    invocations.attach(future, invocation);
    expect(invocations.open).toBe(1);
    returns(future);
    expect(segment.calls.map(({ kind }) => kind)).toEqual(['returned']);
  });
});

/** Invocations of a context, a settled call's future held once, and what its lifetimes disposed. */
function answering(root: boolean) {
  const disposed: RunObject[] = [];
  const lifetimes = new Lifetimes(
    (object) => {
      disposed.push(object);
      return [];
    },
    valueSemanticsOf([]),
    unlimitedFuel.spend,
  );
  const invocations = new Invocations(new Instance('c', true), lifetimes, undefined);
  const future = new Future(1);
  addHolders(future, 1);
  future.settled = true;
  future.value = 42n;
  const answered: Value[] = [];
  const invocation: Invocation = {
    answer: (end) => {
      if (end.kind === 'returned') {
        answered.push(end.value);
      }
    },
    root,
    hears: () => true,
  };
  invocations.attach(future, invocation);
  return { future, answered, disposed };
}

describe('an invocation answered', () => {
  it('lets go of the future its call gave, once told what it gave', () => {
    const { future, answered, disposed } = answering(false);
    expect(answered).toEqual([42n]);
    expect(holdersOf(future)).toBe(0);
    expect(disposed).toEqual([future]);
  });

  it("leaves the root's future to its answer, which finishes the instance with it", () => {
    const { future, disposed } = answering(true);
    expect(holdersOf(future)).toBe(1);
    expect(disposed).toEqual([]);
  });
});
