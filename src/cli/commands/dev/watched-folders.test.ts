/**
 * The folders `ista dev` watches outside a project (watched-folders.ts): a folder looked in for
 * one file tells of that file alone, a folder read tells of all in it. Over the real disk and
 * Node's own watch, so each step waits for what the system tells.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as passed } from 'node:timers/promises';
import { describe, expect, it } from 'vitest';
import { tempProject } from '../../../../test/project.test-kit.ts';
import { whenTestDone } from '../../../../test/teardowns.ts';
import { WatchedFolders } from './watched-folders.ts';

/** Long enough for the system to tell of a write. */
const told = 500;

/** Waits out what the system still tells of the fixture's own making, then counts from none. */
async function settled(changes: { count: number }): Promise<void> {
  await passed(told);
  changes.count = 0;
}

/** A project in a folder of its own beside a `kit`, watched, and how often it was told of a change. */
function watchedProject(files: Readonly<Record<string, string>> = {}) {
  const above = tempProject({ 'project/main.ista': '', 'kit/api.ista': '', ...files });
  const changes = { count: 0 };
  const watched = new WatchedFolders(join(above, 'project'), () => {
    changes.count += 1;
  });
  whenTestDone(() => watched.close());
  return { above, watched, changes };
}

describe('the folders watched outside a project', () => {
  it('tell of the one file looked for in a folder, not of what else is written there', async () => {
    const { above, watched, changes } = watchedProject();
    watched.watching([join(above, 'package.ista')]);
    await settled(changes);
    writeFileSync(join(above, 'notes.txt'), 'nothing of the project');
    await passed(told);
    expect(changes.count).toBe(0);
    writeFileSync(join(above, 'package.ista'), '');
    await expect.poll(() => changes.count).toBeGreaterThan(0);
  });

  it('tell of anything in a folder that was read, and of a path made where none was', async () => {
    const { above, watched, changes } = watchedProject();
    watched.watching([join(above, 'kit'), join(above, 'kit/queue/jobs.ista')]);
    await settled(changes);
    mkdirSync(join(above, 'kit/queue'));
    await expect.poll(() => changes.count).toBeGreaterThan(0);
  });

  it('watch no folder a later list leaves out', async () => {
    const { above, watched, changes } = watchedProject();
    watched.watching([join(above, 'kit')]);
    watched.watching([]);
    await settled(changes);
    writeFileSync(join(above, 'kit/api.ista'), 'const one = 1\n');
    await passed(told);
    expect(changes.count).toBe(0);
  });
});
