/**
 * A run's fuel (fuel.ts): within a budget nothing happens; past it the step panics with the budget's
 * message; a refill starts the step over; and without a budget it never runs out. A run given its
 * process's heap (heap-growth.ts) spends exactly as one given none, and panics where a look finds
 * the heap grown past what a step may grow it by, measured from the step's start.
 */

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  heapOverrunMessage,
  outOfFuelMessage,
} from '../../../foundation/language/failure-messages.ts';
import { Fuel } from './fuel.ts';
import { lookEvery } from './heap-growth.ts';
import { OutOfFuel } from './out-of-fuel.ts';

describe('fuel', () => {
  it('panics exactly once what a step spent passes its budget', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 1000 }),
        fc.array(fc.integer({ min: 0, max: 100 }), { maxLength: 40 }),
        (limit, spends) => {
          const totals = spends.map((_, at) => spends.slice(0, at + 1).reduce((a, b) => a + b, 0));
          const fuel = new Fuel(limit);
          let panicked: { readonly at: number; readonly error: unknown } | undefined;
          for (const [at, units] of spends.entries()) {
            try {
              fuel.spend(units);
            } catch (error) {
              panicked = { at, error };
              break;
            }
          }
          const over = totals.findIndex((total) => total > limit);
          expect(panicked?.at ?? -1).toBe(over);
          expect(panicked?.error ?? new OutOfFuel()).toEqual(new OutOfFuel());
        },
      ),
    );
  });

  it('starts a step over at a refill', () => {
    const fuel = new Fuel(10);
    fuel.spend(10);
    fuel.refill();
    expect(() => fuel.spend(10)).not.toThrow();
    expect(() => fuel.spend(1)).toThrow(outOfFuelMessage);
  });

  it('never runs out without a budget', () => {
    const fuel = new Fuel(undefined);
    for (let spent = 0; spent < 5; spent += 1) {
      fuel.spend(2 ** 31);
    }
    expect(fuel.left).toBeGreaterThan(0);
  });
});

/** A heap of `limit` bytes whose use a test sets, counting the looks taken at it. */
function heapOf(limit: number) {
  const heap = { now: 0, looks: 0 };
  const read = {
    limit,
    used: () => {
      heap.looks += 1;
      return heap.now;
    },
  };
  return { heap, read };
}

const gigabyte = 2 ** 30;

describe('fuel of a run given the heap of its process', () => {
  it('panics at the same spend as a run given none, however its spends fall across stretches', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 5 * lookEvery }),
        fc.array(fc.integer({ min: 0, max: 2 * lookEvery }), { maxLength: 12 }),
        (limit, spends) => {
          /** Where `fuel` threw as `spends` were spent, and what it threw; -1 if it never did. */
          const outOf = (fuel: Fuel) => {
            let thrown: unknown;
            const at = spends.findIndex((units) => {
              try {
                fuel.spend(units);
                return false;
              } catch (error) {
                thrown = error;
                return true;
              }
            });
            return { at, thrown };
          };
          expect(outOf(new Fuel(limit, heapOf(8 * gigabyte).read))).toEqual(outOf(new Fuel(limit)));
        },
      ),
    );
  });

  it('looks once a stretch, and panics at the look finding the heap grown too far', () => {
    const { heap, read } = heapOf(8 * gigabyte);
    const fuel = new Fuel(100 * lookEvery, read);
    const atStart = heap.looks;
    fuel.spend(lookEvery);
    expect(heap.looks).toBe(atStart);
    fuel.spend(1);
    expect(heap.looks).toBe(atStart + 1);
    heap.now = gigabyte;
    // Nothing looks before the stretch ends, so where it panics is the look's, not the growth's.
    expect(() => fuel.spend(lookEvery - 1)).not.toThrow();
    expect(() => fuel.spend(1)).toThrow(heapOverrunMessage);
  });

  it('measures growth from the step it refills, and allows half of what the engine has left', () => {
    const { heap, read } = heapOf(gigabyte);
    heap.now = gigabyte / 2;
    const fuel = new Fuel(100 * lookEvery, read);
    heap.now += gigabyte / 8;
    expect(() => fuel.spend(lookEvery + 1)).not.toThrow();
    heap.now += gigabyte / 4;
    expect(() => fuel.spend(lookEvery)).toThrow(heapOverrunMessage);
    fuel.refill();
    expect(() => fuel.spend(lookEvery + 1)).not.toThrow();
  });
});
