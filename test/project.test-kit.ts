/**
 * Real projects on disk for tests: each is a fresh temporary directory, removed after the test that
 * made it (test/teardowns.ts), or by the global setup that wrote one for the whole run, so loading
 * and the CLI are exercised against the file system the way users meet them.
 */

import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { whenFileDone, whenTestDone } from './teardowns.ts';

/** A temporary directory holding `files`, by path relative to it; returns its absolute path. */
export function tempProject(files: Readonly<Record<string, string>> = {}): string {
  const root = writtenProject(files);
  whenTestDone(() => removedProject(root));
  return root;
}

/** `tempProject`, kept until the test file making it is done: what its tests all write into. */
export function fileTempProject(files: Readonly<Record<string, string>> = {}): string {
  const root = writtenProject(files);
  whenFileDone(() => removedProject(root));
  return root;
}

/** Removes the project `writtenProject` wrote at `root`. */
export function removedProject(root: string): void {
  rmSync(root, { recursive: true, force: true });
}

/** A temporary directory holding `files`, kept until its writer removes it (`removedProject`). */
export function writtenProject(files: Readonly<Record<string, string>>): string {
  const root = mkdtempSync(join(tmpdir(), 'ista-cli-'));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

/** A minute ago: an mtime long settled, which a kept reading of the disk asks for (`DiskReadings`). */
const longAgo = new Date(Date.now() - 60_000);

/** Writes `text` to `file`, its times set a minute back as a file long left alone has them. */
export function settledFile(file: string, text: string): string {
  writeFileSync(file, text);
  return settledPath(file);
}

/** Sets the times of what is at `path`, a folder too, a minute back: a change of it still shows. */
function settledPath(path: string): string {
  utimesSync(path, longAgo, longAgo);
  return path;
}

/**
 * Writes `text` to the file at `path` from `root`, its folders made, the file and each folder up
 * to `root` settled (`settledFile`): a project left alone a while, of which a kept reading
 * tells this change and no other.
 */
export function settledUnder(root: string, path: string, text: string): string {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  settledFile(file, text);
  for (let folder = dirname(file); folder.startsWith(root); folder = dirname(folder)) {
    settledPath(folder);
  }
  return file;
}

/** `tempProject`, every file and folder of it settled (`settledUnder`). */
export function settledProject(files: Readonly<Record<string, string>> = {}): string {
  const root = settledPath(tempProject());
  for (const [path, text] of Object.entries(files)) {
    settledUnder(root, path, text);
  }
  return root;
}
