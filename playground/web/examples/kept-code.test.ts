/**
 * The code kept across a reload (kept-code.ts): whatever a storage holds or refuses, reading gives
 * what was kept or nothing, and never throws.
 */

import fc from 'fast-check';
import { expect, it } from 'vitest';
import { browserStorage, type CodeStorage, keepCode, readKeptCode } from './kept-code.ts';

/** A storage holding what it is given, as a browser's does. */
function holding(initial?: string): CodeStorage {
  let held = initial ?? null;
  return {
    getItem: () => held,
    setItem: (_key, value) => {
      held = value;
    },
  };
}

it('reads back the example and the text it kept, whatever they are', () => {
  fc.assert(
    fc.property(fc.string(), fc.string(), (example, text) => {
      const storage = holding();
      keepCode(storage, { example, text });
      expect(readKeptCode(storage)).toEqual({ example, text });
    }),
  );
});

it('reads back the breakpoints kept with the code, and no code with something else in their place', () => {
  const kept = {
    example: 'a',
    text: 'b',
    breakpoints: { at: [{ module: '/pkg/main', line: 3, on: false }], on: true },
  };
  const storage = holding();
  keepCode(storage, kept);
  expect(readKeptCode(storage)).toEqual(kept);
  for (const breakpoints of [
    null,
    1,
    {},
    { at: [null], on: true },
    { at: [{ line: 3 }], on: true },
  ]) {
    expect(readKeptCode(holding(JSON.stringify({ ...kept, breakpoints })))).toBeUndefined();
  }
});

it('reads nothing from whatever else a storage holds', () => {
  fc.assert(
    fc.property(fc.oneof(fc.string(), fc.json()), (held) => {
      const kept = readKeptCode(holding(held));
      // Only what `keepCode` writes is read; any other text is nothing kept.
      expect(
        kept === undefined || (typeof kept.example === 'string' && typeof kept.text === 'string'),
      ).toBe(true);
    }),
  );
  expect(readKeptCode(holding('{"example":1,"text":"x"}'))).toBeUndefined();
  expect(readKeptCode(holding())).toBeUndefined();
});

it('goes on where the storage refuses', () => {
  const refusing: CodeStorage = {
    getItem: () => {
      throw new Error('denied');
    },
    setItem: () => {
      throw new Error('full');
    },
  };
  expect(() => keepCode(refusing, { example: 'a', text: 'b' })).not.toThrow();
  expect(readKeptCode(refusing)).toBeUndefined();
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
    keepCode(storage, { example: 'a', text: 'b' });
    expect(readKeptCode(storage)).toBeUndefined();
  } finally {
    if (own === undefined) {
      Reflect.deleteProperty(globalThis, 'localStorage');
    } else {
      Object.defineProperty(globalThis, 'localStorage', own);
    }
  }
});
