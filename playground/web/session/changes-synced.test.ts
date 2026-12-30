/**
 * A wait for the changes a page made (changes-synced.ts): it settles once the server took as many,
 * and at once where it already had.
 */

import { expect, it } from 'vitest';
import { changesSynced } from './changes-synced.ts';

const settled = async (wait: Promise<void>) => {
  let isSettled = false;
  wait.then(() => {
    isSettled = true;
  });
  await Promise.resolve();
  await Promise.resolve();
  return isSettled;
};

it('waits until as many were taken as asked, each wait for its own', async () => {
  const changes = changesSynced();
  const [second, third] = [changes.reached(2), changes.reached(3)];
  changes.synced();
  expect(await settled(second)).toBe(false);
  changes.synced();
  expect(await settled(second)).toBe(true);
  expect(await settled(third)).toBe(false);
  changes.synced();
  expect(await settled(third)).toBe(true);
});

it('settles at once for changes already taken', async () => {
  const changes = changesSynced();
  expect(await settled(changes.reached(0))).toBe(true);
  changes.synced();
  expect(await settled(changes.reached(1))).toBe(true);
});
