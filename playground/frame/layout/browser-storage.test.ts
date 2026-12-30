/**
 * What the page keeps in the browser (browser-storage.ts): whatever a storage holds or refuses,
 * reading gives what was kept or nothing, and never throws.
 */

import fc from 'fast-check';
import { expect, it } from 'vitest';
import { storageHolding } from './browser-storage.test-kit.ts';
import { browserStorage, type KeepingStorage, keep, readKept } from './browser-storage.ts';

const isNumber = (value: unknown): value is number => typeof value === 'number';

it('reads back what it kept, and nothing of what it does not know', () => {
  const storage = storageHolding();
  keep(storage, 'width', 240);
  expect(readKept(storage, 'width', isNumber)).toBe(240);
  expect(readKept(storage, 'other', isNumber)).toBeUndefined();
  fc.assert(
    fc.property(fc.oneof(fc.string(), fc.json()), (held) => {
      const read = readKept(storageHolding(held), 'width', isNumber);
      expect(read === undefined || typeof read === 'number').toBe(true);
    }),
  );
});

it('goes on where the storage refuses', () => {
  const refusing: KeepingStorage = {
    getItem: () => {
      throw new Error('denied');
    },
    setItem: () => {
      throw new Error('full');
    },
  };
  expect(() => keep(refusing, 'width', 1)).not.toThrow();
  expect(readKept(refusing, 'width', isNumber)).toBeUndefined();
});

it('keeps nothing, and does not throw, where the browser refuses to name its storage', () => {
  const own = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get: () => {
      throw new Error('SecurityError');
    },
  });
  try {
    const storage = browserStorage();
    keep(storage, 'width', 1);
    expect(readKept(storage, 'width', isNumber)).toBeUndefined();
  } finally {
    if (own === undefined) {
      Reflect.deleteProperty(globalThis, 'localStorage');
    } else {
      Object.defineProperty(globalThis, 'localStorage', own);
    }
  }
});
