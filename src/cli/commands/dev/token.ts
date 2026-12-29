/**
 * The token of a project's `ista dev` (docs/work/playground/design.md §8): what its page's
 * address begins with, so only whoever was given the address reaches the server.
 *
 * - **Made once per project and kept,** so the page left open finds a restarted `ista dev` at the
 *   address it has. A token made for each run would leave that page asking a server that refuses
 *   it, with no way to learn the new address.
 * - **Kept in the user's own folder, never the project's:** a project's files are shared (a
 *   repository, a synced folder), and a token there would be everyone's. The file is the user's
 *   alone to read, and so is its folder.
 * - A project is its package root's path as the disk resolves it, so two ways to the one folder
 *   share a token.
 */

import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { orNothing } from '../../../project/errno.ts';

/** Random bytes in a token: more than anyone guesses, written in 32 characters of an address. */
const tokenBytes = 24;

/** The token of the project at `root`, kept under the folder `kept`: read, or made and written. */
export function projectToken(root: string, kept: string): string {
  const project = createHash('sha256').update(realpathSync.native(root)).digest('hex');
  const file = join(kept, project);
  const held = orNothing(() => readFileSync(file, 'utf8'));
  if (held !== undefined && held !== '') {
    return held;
  }
  const token = randomBytes(tokenBytes).toString('base64url');
  mkdirSync(kept, { recursive: true, mode: 0o700 });
  writeFileSync(file, token, { mode: 0o600 });
  return token;
}
