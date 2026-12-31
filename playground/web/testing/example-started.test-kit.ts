/**
 * An example run as a page runs it, in a test's own thread: its build (`exampleBuild`,
 * ../session/page-program.ts) held by a session whose runner loads the page's own host modules by
 * the addresses the example lists them at, and its `main` started. One home for it, so the site's
 * examples and a plug-in's (the ORM's shop) are run the same way, and each test waits for the end
 * it is about.
 */

import type { BuildMade, RunnerHandle } from '@istalang/ista/playground';
import {
  filedTextModules,
  pairedRunner,
  type SessionTested,
  sessionTest,
} from '@istalang/ista/playground/testing/run';
import { tempProject } from '../../../test/project.test-kit.ts';
import { whenTestDone } from '../../../test/teardowns.ts';
import type { BundledModules } from '../held-modules.ts';
import { bundleImport } from '../runner-host.ts';

/** How an example's run is tested. */
export interface ExampleTested extends SessionTested {
  /** What the session's runner is, given the one that runs the example: one overheard, where a test listens. */
  readonly over?: (runner: RunnerHandle) => RunnerHandle;
}

/**
 * The session of `build`, an example's, on `hosts`, its `main` started on the build taken; closed
 * once the test is done.
 */
export async function exampleStarted(
  build: BuildMade,
  hosts: BundledModules,
  { over = (runner) => runner, ...tested }: ExampleTested = {},
) {
  // An example's program is large: read from a file, its frames cost a stack read nothing.
  const imported = filedTextModules(tempProject(), bundleImport(hosts));
  const session = sessionTest(build, { runners: () => over(pairedRunner(imported)) }, tested);
  whenTestDone(session.close);
  const { run } = await session.until(
    'the build to be taken',
    ({ build: shown }) => shown?.taken !== undefined,
  );
  if (run?.refused !== undefined) {
    throw new Error(`The example's start was refused: ${JSON.stringify(run.refused)}`);
  }
  await session.startMain();
  return session;
}
