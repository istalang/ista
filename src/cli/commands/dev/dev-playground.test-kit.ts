/**
 * The fixture project's playground as `ista dev` composes it (dev-playground.ts), started in the
 * test's own process on a runner in its thread, over a built page's folder a test names: a stub
 * by day, the package's own where a test has the build. Any other project is started alike
 * (`startedProject`).
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tempProject } from '../../../../test/project.test-kit.ts';
import { whenTestDone } from '../../../../test/teardowns.ts';
import { pairedRunner } from '../../../playground/runner/paired-runner.test-kit.ts';
import { diskFiles, keptDiskFiles } from '../../../project/files/disk-files.ts';
import { testSideRunner } from '../../../runtime/host/side-program.test-kit.ts';
import { entryLocation } from '../../compile-entry.ts';
import { builtPage, fixtureProject, pageAt } from './dev.test-kit.ts';
import { type DevPlayground, startedPlayground } from './dev-playground.ts';

/** The fixture project's playground started over the built page in `page`, and its page. */
export const startedFixture = (page = builtPage()) => startedProject(fixtureProject(), { page });

/** What a test names of the playground it starts; the rest is the fixture's. */
interface Started extends Partial<Pick<DevPlayground, 'page' | 'runners' | 'tokens'>> {
  readonly entry?: string;
}

/** The playground of the program `entry` names in the project at `cwd`, started, and its page. */
export async function startedProject(cwd: string, started: Started = {}) {
  const {
    entry,
    page = builtPage(),
    runners = pairedRunner,
    tokens = join(tempProject(), 'dev'),
  } = started;
  const located = entryLocation({ cwd, files: diskFiles }, entry, testSideRunner);
  if (located.kind !== 'located') {
    throw new Error(`The project at ${cwd} names no program: ${located.kind}.`);
  }
  const failures: string[] = [];
  const playground = await startedPlayground({
    program: { cwd, entry, located },
    files: keptDiskFiles,
    sideRunner: testSideRunner,
    port: 0,
    runners,
    page,
    tokens,
    failed: (message) => failures.push(message),
  });
  whenTestDone(() => playground.close());
  const rewrite = (file: string, change: (text: string) => string) =>
    writeFileSync(join(cwd, file), change(readFileSync(join(cwd, file), 'utf8')));
  const fetched = async (address: string) => {
    const response = await fetch(new URL(address, playground.address));
    return { status: response.status, text: await response.text() };
  };
  return { playground, page: pageAt(playground.address), rewrite, fetched, failures };
}
