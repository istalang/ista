/**
 * `ista dev` over the page the package ships (`dist/playground-page/`), where the stub of a day's
 * tests can't tell: the classes the real page and kit use reach the one stylesheet, read off the
 * page's built scripts, with nothing written beside them to say which they are.
 */

import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { distRoot } from '../../../../test/built-modules.test-kit.ts';
import { localAddresses } from '../../../playground/page/local/local-addresses.ts';
import { startedFixture } from './dev-playground.test-kit.ts';

it("gives the built page's own classes, the kit's and the theme's tokens in the one stylesheet", async () => {
  const { page, fetched } = await startedFixture(
    fileURLToPath(new URL('playground-page', distRoot())),
  );
  await page.until('the first build', ({ build }) => build?.taken !== undefined);
  const sheet = await fetched(localAddresses.stylesheet(0));
  expect(sheet.status).toBe(200);
  for (const rule of ['.bg-pane', '.text-ink', '.h-dvh', '.small\\:hidden']) {
    expect(sheet.text).toContain(rule);
  }
  expect(sheet.text).toContain('--color-ice');
});
