/**
 * The library's panel as `ista dev` serves it to a page: bundled sharing what the built page
 * shares, React and the kit. A value taken from the toolchain's whole entry instead of the kit is
 * refused there, and the panel would say it could not be loaded.
 */

import { describe, expect, it } from 'vitest';
import { sharedFiles } from '../../../../../playground/build/shared-modules.ts';
import { Panels } from '../../../../../src/cli/commands/dev/panels.ts';

const throwsOnly = /^throw new Error\(".+"\);\n$/su;

describe("the library's Database panel, bundled for a page", () => {
  it('loads: every value it imports is its own, React or the kit', async () => {
    const page = {
      imports: Object.fromEntries(Object.keys(sharedFiles).map((name) => [name, `./${name}.js`])),
      sharedExports: {},
      styles: '@import "tailwindcss";',
    };
    const panels = new Panels(page, []);
    panels.listed('orm/database', new URL('./database-panel.tsx', import.meta.url).href);
    const code = (await panels.module('orm/database')) ?? '';
    expect(code.match(throwsOnly)?.[0]).toBeUndefined();
  });
});
