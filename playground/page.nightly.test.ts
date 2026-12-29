/**
 * The page in a browser: it mounts, and its stylesheet reaches it, which no component test sees
 * (happy-dom does no layout and loads no stylesheet).
 */

import { expect, it } from 'vitest';
import { longTestTimeout } from '../test/timeouts.ts';
import { openedPage } from './browser.test-kit.ts';

it('mounts styled in a browser', { timeout: longTestTimeout }, async () => {
  const page = await openedPage();
  const heading = page.getByRole('heading', { name: 'Ista playground' });
  await heading.waitFor();
  // Tailwind's `font-semibold`: the browser's own weight for a heading is 700.
  expect(await heading.evaluate((element) => getComputedStyle(element).fontWeight)).toBe('600');
});
