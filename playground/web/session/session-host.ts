/**
 * The body of a session's web worker (docs/work/playground/design.md §3): the session, the
 * compiler and the language server in one worker, so the editor's server and a build read one
 * workspace, and a second worker per runner, which the session alone makes and kills. A page's own
 * worker module calls it, naming its runner's module so its bundler finds it:
 *
 *     serveSession({
 *       runner: () => new Worker(new URL('./runner.worker.ts', import.meta.url), { type: 'module' }),
 *     });
 *
 * - **The editor owns the text.** Nothing here writes the program's text: it reaches the workspace
 *   as the editor's edits alone, through the language server, so the two can't drift. An example
 *   chosen changes whose host modules the next build lists, and the files that lie around the
 *   program (its package's, a library's), which nobody edits.
 * - **A build is of a document version** (`build { version }`): it waits until the server wrote
 *   that version (document-versions.ts), then builds what the workspace holds, which may be newer.
 *   A workspace unchanged since the last build, for the same example, makes no new one.
 * - **Another example is a clean start:** what ran is stopped as it is chosen, and the build of
 *   its text is taken as soon as it is made, on a new runner, with its host modules.
 */

import { serveLanguage } from '@istalang/ista/language-server';
import { runnerAt, Session, type Shell, type Told } from '@istalang/ista/playground';
import {
  BrowserMessageReader,
  BrowserMessageWriter,
  createConnection,
} from 'vscode-languageserver/browser';
import { heldAt } from '../held-modules.ts';
import { workerScope } from '../worker-scope.ts';
import { documentVersions } from './document-versions.ts';
import { pageProgram } from './page-program.ts';
import { sessionDispatch } from './session-dispatch.ts';
import type { AskedOfSession, FromSession, SessionOpening, ToSession } from './session-messages.ts';
import { programDocument } from './workspace-document.ts';

/** What a page's worker module gives its session. */
export interface SessionHosting {
  /** A new worker running a runner (../runner-host.ts). */
  readonly runner: () => Worker;
}

/**
 * `worker`, which runs a runner (../runner-host.ts), as a session's runner. Ending the worker
 * stops an endless loop of the program's too.
 */
const workerRunner = (worker: Worker) =>
  runnerAt({
    post: (ask) => worker.postMessage(ask),
    onTold: (heard) => worker.addEventListener('message', ({ data }) => heard(data as Told)),
    // A worker whose script fails to load, or that throws outside a turn, says nothing else.
    onFailed: (failed) => worker.addEventListener('error', ({ message }) => failed(message)),
    end: () => worker.terminate(),
  });

/** The session of `opening`, its builds made from the workspace its language server holds. */
function openedSession({ language, examples, example }: SessionOpening, hosting: SessionHosting) {
  const program = pageProgram('', heldAt(examples, example)?.files);
  const versions = documentVersions();
  serveLanguage(
    createConnection(new BrowserMessageReader(language), new BrowserMessageWriter(language)),
    () => program.projects,
    versions,
  );
  /** The example whose host modules a build lists, and whether its first build is still to come. */
  let chosen = { example, isNew: false };
  let lastBuilt: { readonly checked: unknown; readonly example: string } = {
    checked: undefined,
    example,
  };
  const shell: Shell = {
    example: async ({ id }) => {
      const asked = heldAt(examples, id);
      if (asked === undefined) {
        throw new Error(`This playground has no example '${id}'.`);
      }
      chosen = { example: id, isNew: true };
      program.lay(asked.files);
      // Refused where nothing runs, which is as well.
      await session.send(session.id, { kind: 'stop' });
    },
    build: async ({ version }) => {
      const stands = await versions.reached(programDocument, version);
      const checked = program.checked();
      if (lastBuilt.checked === checked && lastBuilt.example === chosen.example) {
        return;
      }
      lastBuilt = { checked, example: chosen.example };
      const { build, path, module } = program.built();
      // The one file's digest is the version its document stands at: the editor numbers every
      // change of it.
      const files = [{ path, module, digest: String(stands) }];
      session.made({ ...build, hosts: heldAt(examples, chosen.example)?.hosts ?? [], files });
      if (chosen.isNew && build.kind === 'built') {
        chosen = { ...chosen, isNew: false };
        // Refused where the build was taken as it was made, nothing having run.
        await session.send(session.id, { kind: 'takeBuild' });
      }
    },
  };
  const session: Session = new Session({
    id: crypto.randomUUID(),
    runners: () => workerRunner(hosting.runner()),
    every: (milliseconds, tick) => {
      const ticking = setInterval(tick, milliseconds);
      return () => clearInterval(ticking);
    },
    realNow: () => Date.now(),
    shell,
  });
  return session;
}

/** Runs a page's session in this worker, opened by the page's first message. */
export function serveSession(hosting: SessionHosting): void {
  const tell = (said: FromSession) => workerScope.postMessage(said);
  let asked: ((asked: AskedOfSession) => void) | undefined;
  workerScope.addEventListener('message', ({ data }) => {
    const heard = data as ToSession;
    if (heard.kind === 'open') {
      asked = sessionDispatch(openedSession(heard, hosting), tell);
    } else if (asked === undefined) {
      throw new Error("A session's worker is opened before anything is asked of it.");
    } else {
      asked(heard);
    }
  });
}
