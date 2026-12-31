/**
 * The body of a session's web worker (docs/arch/playground.md): the session, the
 * compiler and the language server in one worker, so the editor's server and a build read one
 * workspace, and a second worker per runner, which the session alone makes and kills. A page's own
 * worker module calls it, naming its runner's module so its bundler finds it:
 *
 *     serveSession({
 *       runner: () => new Worker(new URL('./runner.worker.ts', import.meta.url), { type: 'module' }),
 *     });
 *
 * - **The editor owns the project's files.** Nothing here writes one: each reaches the workspace
 *   as the editor's document alone, through the language server, made, edited, renamed and deleted
 *   there, so the two can't drift. An example chosen changes whose host modules the next build
 *   lists, and the files of the packages the project links, which lie outside it and nobody edits.
 * - **A build is of the texts as the page had them** (`build { version }`, the changes it had
 *   made): it waits until the server took as many (changes-synced.ts), then builds what the
 *   workspace holds, which may be newer.
 *   Texts and host modules alike the last build's, for the same example, make no new one.
 * - **A change builds nothing, and says how the texts stand:** a moment after the server took one,
 *   the session is told what the workspace reads as now (`Session.textsRead`), so the page says
 *   whether the build in use is of these texts. After a moment, not at each: the reading loads
 *   the program, which a keystroke should not wait for.
 * - **Another example is a clean start:** what ran is stopped as it is chosen, nothing of it left to
 *   show, and the build of its text, which the page asks for, is taken as it is made, on a new
 *   runner, with its host modules. Where nothing ran nothing is stopped: the page would say it was.
 */

import { serveLanguage } from '@istalang/ista/language-server';
import {
  type EventOf,
  realTime,
  runnerAt,
  Session,
  type Shell,
  type Told,
} from '@istalang/ista/playground';
import {
  BrowserMessageReader,
  BrowserMessageWriter,
  createConnection,
} from 'vscode-languageserver/browser';
import { heldAt } from '../held-modules.ts';
import { workerScope } from '../worker-scope.ts';
import { changesSynced } from './changes-synced.ts';
import { pageProgram } from './page-program.ts';
import { sessionDispatch } from './session-dispatch.ts';
import type { AskedOfSession, FromSession, SessionOpening, ToSession } from './session-messages.ts';
import { outsideProject } from './workspace-document.ts';

/** How long after the server took a change the texts are read, in milliseconds. */
const readAfter = 120;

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
  const program = pageProgram('', outsideProject(heldAt(examples, example)?.files));
  const changes = changesSynced();
  /** The example whose host modules a build lists. */
  let chosen = example;
  const hosts = () => heldAt(examples, chosen)?.hosts ?? [];
  let reading: ReturnType<typeof setTimeout> | undefined;
  serveLanguage(
    createConnection(new BrowserMessageReader(language), new BrowserMessageWriter(language)),
    () => program.projects,
    {
      synced: () => {
        changes.synced();
        clearTimeout(reading);
        reading = setTimeout(() => session.textsRead(program.texts(hosts(), chosen)), readAfter);
      },
    },
  );
  let life: EventOf<'run'>['life'] = 'none';
  const shell: Shell = {
    example: async ({ id }) => {
      const asked = heldAt(examples, id);
      if (asked === undefined) {
        throw new Error(`This playground has no example '${id}'.`);
      }
      chosen = id;
      program.lay(outsideProject(asked.files));
      if (life === 'live') {
        await session.send(session.id, { kind: 'stop' });
        await session.send(session.id, { kind: 'tryAgain' });
      }
    },
    build: async ({ version }) => {
      await changes.reached(version ?? 0);
      const make = program.pending(hosts(), chosen);
      if (make !== undefined) {
        await session.building(make);
      }
    },
    source: program.source,
  };
  const session: Session = new Session({
    id: crypto.randomUUID(),
    runners: () => workerRunner(hosting.runner()),
    ...realTime,
    shell,
  });
  session.listen(undefined, (event) => {
    if (event.kind === 'run') {
      ({ life } = event);
    }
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
