/**
 * `ista dev` over the page the package ships (`dist/playground-page/`), where the stub of a day's
 * tests can't tell: the classes the real page and kit use reach the one stylesheet, read off the
 * page's built scripts, with nothing written beside them to say which they are; and the page's
 * icon, which a browser asks of the server's root, where nothing is served, unless the page links
 * one beside itself.
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { distRoot } from '../../../../test/built-modules.test-kit.ts';
import { localAddresses } from '../../../playground/page/local/local-addresses.ts';
import { startedFixture } from './dev-playground.test-kit.ts';

const builtPage = fileURLToPath(new URL('playground-page', distRoot()));
const iconLinked = /<link rel="icon" href="(?<icon>[^"]+)"/u;

it("gives the built page's own classes, the kit's and the theme's tokens in the one stylesheet", async () => {
  const { page, fetched } = await startedFixture(builtPage);
  await page.until('the first build', ({ build }) => build?.taken !== undefined);
  const sheet = await fetched(localAddresses.stylesheet(0));
  expect(sheet.status).toBe(200);
  for (const rule of ['.bg-pane', '.text-ink', '.h-dvh', '.small\\:hidden']) {
    expect(sheet.text).toContain(rule);
  }
  expect(sheet.text).toContain('--color-ice');
});

it("serves the brand's symbol as the icon the page links", async () => {
  const { fetched } = await startedFixture(builtPage);
  const icon = iconLinked.exec((await fetched('./')).text)?.groups?.icon ?? 'no icon linked';
  const served = await fetched(icon);
  expect(served.status).toBe(200);
  expect(served.text).toBe(
    readFileSync(new URL('../../../../brand/symbol.svg', import.meta.url), 'utf8'),
  );
});
