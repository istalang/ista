import fc from 'fast-check';
import { expect, it } from 'vitest';
import { textAtModuleAddress, textModuleAddress } from './module-addresses.ts';

it("reads back the text of a text module's address, named by itself, and none of another address", () => {
  fc.assert(
    fc.property(fc.string({ unit: 'grapheme' }), (code) => {
      const text = textAtModuleAddress(textModuleAddress(code));
      expect(text?.startsWith(`${code}\n//# sourceURL=text-module-`)).toBe(true);
    }),
  );
  expect(textAtModuleAddress('file:///program.js')).toBeUndefined();
});
