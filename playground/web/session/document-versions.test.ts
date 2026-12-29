/**
 * A wait for a document's version (document-versions.ts): it settles once that version or a
 * later one was written, of that document, and at once where it already was.
 */

import { expect, it } from 'vitest';
import { documentVersions } from './document-versions.ts';

const settled = async (wait: Promise<number>) => {
  let isSettled = false;
  wait.then(() => {
    isSettled = true;
  });
  await Promise.resolve();
  await Promise.resolve();
  return isSettled;
};

it('waits for the version asked, of the document asked', async () => {
  const versions = documentVersions();
  const wait = versions.reached('file:///play/main.ista', 3);
  versions.written('file:///play/main.ista', 2);
  versions.written('file:///play/other.ista', 9);
  expect(await settled(wait)).toBe(false);
  versions.written('file:///play/main.ista', 4);
  expect(await settled(wait)).toBe(true);
});

it('settles at once for a version already written, and holds several waits', async () => {
  const versions = documentVersions();
  versions.written('a', 5);
  expect(await settled(versions.reached('a', 5))).toBe(true);
  expect(await settled(versions.reached('a', 1))).toBe(true);
  const [sixth, eighth] = [versions.reached('a', 6), versions.reached('a', 8)];
  versions.written('a', 6);
  expect(await settled(sixth)).toBe(true);
  expect(await settled(eighth)).toBe(false);
  versions.written('a', 9);
  expect(await eighth).toBe(9);
  expect(await versions.reached('a', 2)).toBe(9);
});
