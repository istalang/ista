/**
 * The body of a runner's web worker: the package's `runner` on the worker's messages to its
 * session. A page's own worker module calls it with the host modules its examples list:
 *
 *     serveRunner({ 'host:/mail.ts': () => import('./hosts/mail.ts') });
 *
 * - **Host modules are the bundle's own,** found by the address an example lists them at: a
 *   page's build has no address a worker could import a module's source from, so the worker's
 *   module names each, and the bundler puts them in the worker's graph.
 * - **A worker a start: clean.** Each runner is a new worker, which loads its modules anew, so a
 *   stand-in keeps its state in its module, as in a worker thread.
 * - The program's own module is loaded by the platform, from its text (a `data:` address).
 */

import {
  type Ask,
  type ModuleImport,
  platformImport,
  runner,
  type Told,
} from '@istalang/ista/playground';
import { type BundledModules, heldAt } from './held-modules.ts';
import { workerScope } from './worker-scope.ts';

/** The import of a runner whose host modules are those of `hosts`: any other is the platform's. */
export const bundleImport =
  (hosts: BundledModules): ModuleImport =>
  (url) =>
    heldAt(hosts, url)?.() ?? platformImport(url);

/** Runs a runner in this worker, its host modules those of `hosts`. */
export function serveRunner(hosts: BundledModules = {}): void {
  runner(
    {
      send: (told: Told) => workerScope.postMessage(told),
      receive: (heard) => workerScope.addEventListener('message', ({ data }) => heard(data as Ask)),
    },
    bundleImport(hosts),
  );
}
