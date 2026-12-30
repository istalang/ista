/**
 * The code kept across a reload (kept-code.ts): the example and its project come back as they were
 * kept, and whatever else a storage holds is nothing kept.
 */

import fc from 'fast-check';
import { expect, it } from 'vitest';
import { storageHolding } from '../../frame/layout/browser-storage.test-kit.ts';
import { keepCode, readKeptCode } from './kept-code.ts';

it('reads back the example and the files it kept, whatever they are', () => {
  const texts = fc.dictionary(fc.string(), fc.string(), { noNullPrototype: true });
  fc.assert(
    fc.property(fc.string(), texts, fc.array(fc.string()), (example, others, folders) => {
      const storage = storageHolding();
      const code = { example, files: { ...others, 'main.ista': '1' }, folders };
      keepCode(storage, code);
      expect(readKeptCode(storage)).toEqual(code);
    }),
  );
});

it.each([
  '{"example":1,"files":{"main.ista":"x"},"folders":[]}',
  '{"example":"a","files":{"other.ista":"x"},"folders":[]}',
  '{"example":"a","files":{"main.ista":1},"folders":[]}',
  '{"example":"a","files":{"main.ista":"x"}}',
  '{"example":"a","text":"x"}',
])('reads nothing from %s', (held) => {
  expect(readKeptCode(storageHolding(held))).toBeUndefined();
});
