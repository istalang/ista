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
 *   chosen changes only whose host modules the next build lists.
 * - **A build is of a document version** (`build { version }`): it waits until the server wrote
 *   that version (document-versions.ts), then builds what the workspace holds, which may be newer.
 *   A workspace unchanged since the last build, for the same example, makes no new one.
 * - **Another example is a clean start:** what ran is stopped as it is chosen, and the build of
 *   its text is taken as soon as it is made, on a new runner, with its host modules.
 * - A side program (a constant's call) runs in this worker, bounded by its fuel.
 */

import { sideProgramRunner } from '@istalang/ista/compiler';
import { memoryFiles, servedProjects, serveLanguage } from '@istalang/ista/language-server';
import {
  builtFromWorkspace,
  type HostAddress,
  Session,
  type Shell,
} from '@istalang/ista/playground';
import { stdNatives } from '@istalang/ista/stdlib';
import {
  BrowserMessageReader,
  BrowserMessageWriter,
  createConnection,
} from 'vscode-languageserver/browser';
import { workerScope } from '../worker-scope.ts';
import { documentVersions } from './document-versions.ts';
import type { FromSession, SessionOpening, ToSession } from './session-messages.ts';
import { workerRunner } from './worker-runner.ts';
import { programDocument, programFile, workspaceRoot } from './workspace-document.ts';

/** What a page's worker module gives its session. */
export interface SessionHosting {
  /** A new worker running a runner (../runner-host.ts). */
  readonly runner: () => Worker;
}

/** The session of `opening`, its builds made from the workspace its language server holds. */
function openedSession({ language, hosts, example }: SessionOpening, hosting: SessionHosting) {
  const sideRunner = sideProgramRunner(stdNatives);
  const projects = servedProjects(workspaceRoot, {
    files: memoryFiles(new Map([[programFile, '']])),
    sideRunner,
  });
  const versions = documentVersions();
  serveLanguage(
    createConnection(new BrowserMessageReader(language), new BrowserMessageWriter(language)),
    () => projects,
    versions,
  );
  /** The example whose host modules a build lists, and whether its first build is still to come. */
  let chosen = { example, isNew: false };
  let lastBuilt: { readonly program: unknown; readonly example: string } | undefined;
  const hostsOf = (id: string): readonly HostAddress[] | undefined =>
    Object.hasOwn(hosts, id) ? hosts[id] : undefined;
  const shell: Shell = {
    example: async ({ id }) => {
      if (hostsOf(id) === undefined) {
        throw new Error(`This playground has no example '${id}'.`);
      }
      chosen = { example: id, isNew: true };
      // Refused where nothing runs, which is as well.
      await session.send(session.id, { kind: 'stop' });
    },
    build: async ({ version }) => {
      const stands = await versions.reached(programDocument, version);
      const { workspace, documents } = projects.of(programDocument);
      const { program } = workspace;
      if (lastBuilt?.program === program && lastBuilt.example === chosen.example) {
        return;
      }
      lastBuilt = { program, example: chosen.example };
      const module = documents.moduleOf(programDocument);
      const built = builtFromWorkspace(workspace, module, sideRunner);
      // The one file's digest is the version its document stands at: the editor numbers every
      // change of it.
      const files = [{ path: programFile, module, digest: String(stands) }];
      session.made({ ...built, hosts: hostsOf(chosen.example) ?? [], files });
      if (chosen.isNew && built.kind === 'built') {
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
  const streams = new Map<number, () => void>();
  let session: Session | undefined;
  workerScope.addEventListener('message', ({ data }) => {
    const asked = data as ToSession;
    if (asked.kind === 'open') {
      session = openedSession(asked, hosting);
      return;
    }
    if (session === undefined) {
      throw new Error("A session's worker is opened before anything is asked of it.");
    }
    const { id: own } = session;
    switch (asked.kind) {
      case 'command':
        session.send(own, asked.command).then(
          (answer) => tell({ kind: 'answer', id: asked.id, answer }),
          (error: unknown) =>
            tell({ kind: 'answer', id: asked.id, answer: { kind: 'refused', why: String(error) } }),
        );
        return;
      case 'events': {
        const { stream } = asked;
        streams.set(
          stream,
          session.listen(asked.after, (event) => tell({ kind: 'event', stream, event })),
        );
        return;
      }
      default:
        streams.get(asked.stream)?.();
        streams.delete(asked.stream);
    }
  });
}
