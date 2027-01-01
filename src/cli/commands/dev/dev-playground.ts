/**
 * A project's playground as `ista dev` holds it (docs/arch/playground.md): the session
 * in this process, its builds made from the project's files when a page asks for one, its panels
 * bundled as they are asked for, all behind the local server.
 *
 * - **One loop for whatever moved:** a change in a watched folder says only that something did
 *   (watched-folders.ts). After a pause that lets a save of several files finish, the session is
 *   told how the program's texts now stand, and each bundled panel a file of which moved is told
 *   changed, which loads that panel again in the pages, whole: a panel keeps no state the session
 *   doesn't.
 * - **The page edits the project's own files** (project/project-edits.ts): it lists them and writes
 *   one, and a write is a change of the disk like any other, heard by the same watch.
 * - **A change builds nothing.** The first build is made as the playground starts; every later
 *   one is a page's `build` command, of the disk as it then stands. A panel is no part of a
 *   build, so its reload stays automatic.
 * - **The session hears its own stand-ins** to learn each panel's file: the runner resolved its
 *   address against the host module that lists it.
 * - A host module's own file is loaded anew by the next runner, so an edit of one shows at the
 *   next clean start; it is no new build.
 * - Its seams are where it runs: the runners, the built page's folder, where the token is kept.
 *   The command gives the toolchain's own; a test, a runner in its own thread.
 */

import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { SideProgramRunner } from '../../../definition/run/side-programs.ts';
import { servedProjects } from '../../../editor/lsp/served-projects.ts';
import { thrownMessage } from '../../../foundation/structures/thrown.ts';
import { panelKey } from '../../../playground/page/local/local-addresses.ts';
import { type PageOutputs, readPageOutputs } from '../../../playground/page/page-outputs.ts';
import type { RunnerHandle } from '../../../playground/protocol/runner/runner-channel.ts';
import { realTime } from '../../../playground/session/runner-link.ts';
import { Session } from '../../../playground/session/session.ts';
import { orNothing } from '../../../project/errno.ts';
import type { ProjectFiles } from '../../../project/project-files.ts';
import { projectToken } from './admission/token.ts';
import { type LanguageServed, languageServed } from './language-served.ts';
import { Panels } from './panels.ts';
import { type Listening, playgroundServer, type Served } from './playground-server.ts';
import { type ProgramNamed, ProjectBuilds } from './project/project-builds.ts';
import { ProjectEdits } from './project/project-edits.ts';
import { WatchedFolders } from './watched-folders.ts';

/** What a project's playground is started with. */
export interface DevPlayground {
  readonly program: ProgramNamed;
  /** The disk, each file read once while it stays as it is. */
  readonly files: ProjectFiles;
  readonly sideRunner: SideProgramRunner;
  /** The port its server listens at; 0 for any free one. */
  readonly port: number;
  /** A new runner of the program. */
  readonly runners: () => RunnerHandle;
  /** The folder of the built page. */
  readonly page: string;
  /** The folder the projects' tokens are kept in. */
  readonly tokens: string;
  /** Told what stopped a rebuild that threw: a bug of the toolchain's, which must not end it. */
  readonly failed: (message: string) => void;
}

/** How long after a change the files are read, in milliseconds: a save of several files in one. */
const settleAfter = 60;

/**
 * How often the files are read with no change told, in milliseconds: the net under the watch. A
 * system's watch is live some time after it is asked for (its stream starts on a thread of its
 * own, late on a busy machine), tells nothing of a change made until then, and goes quiet for good
 * once it fails (watched-folders.ts). A reading asks each file read whether it stands as it was,
 * and tells no one where all do (`moved`), so it costs a look at each, seldom.
 * Rejected: reading at a page's command alone, which leaves Run offered over code that changed.
 */
const readAgainEvery = 2000;

/**
 * `run` called once `settleAfter` passed since the last `touch`, and every `readAgainEvery` with
 * none, unless stopped by then.
 */
function settled(run: () => void) {
  let timer: NodeJS.Timeout | undefined;
  const touch = () => {
    clearTimeout(timer);
    timer = setTimeout(run, settleAfter);
  };
  const again = setInterval(touch, readAgainEvery);
  // Nothing of a process is kept alive by it.
  again.unref();
  return {
    touch,
    stop: () => {
      clearTimeout(timer);
      clearInterval(again);
    },
  };
}

/**
 * A session in this process on `given`'s runners, its sources read through `builds`, the
 * project's own files listed and written through `edits`.
 */
function sessionOf(given: DevPlayground, builds: ProjectBuilds, edits: ProjectEdits): Session {
  const session: Session = new Session({
    id: randomUUID(),
    runners: given.runners,
    ...realTime,
    shell: {
      source: builds.source,
      build: () => built(session, builds).then(() => undefined),
      files: edits.files,
      save: edits.save,
    },
  });
  return session;
}

/**
 * Makes `session` the build of the texts as the disk stands, where they are another than the
 * last build's. A build holds this thread for seconds: the pages are told one is under way
 * before it does.
 */
async function built(session: Session, builds: ProjectBuilds): Promise<void> {
  const make = builds.pending();
  if (make !== undefined) {
    await session.building(async () => {
      await new Promise((told) => setImmediate(told));
      return make();
    });
  }
}

/** What the build of the page in `folder` told of it. */
const pageOutputsIn = (folder: string): PageOutputs =>
  readPageOutputs((file) => orNothing(() => readFileSync(join(folder, file), 'utf8')));

/** What a built page writes a class name in: its scripts, and the page itself. */
const classed = ['.js', '.html'];

/** The texts of the built page in `folder` that may hold a class name, every one it holds. */
const pageTextsIn = (folder: string): readonly string[] =>
  readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .filter((file) => classed.some((extension) => file.endsWith(extension)))
    .map((file) => readFileSync(join(folder, file), 'utf8'));

/** `panels` as a server serves them, each bundled panel's files watched (`watchRead`) from then on. */
const watchedPanels = (panels: Panels, watchRead: () => Promise<void>): Served['panels'] => ({
  module: (key) =>
    panels.module(key)?.then(async (module) => {
      await watchRead();
      return module;
    }),
  stylesheet: () => panels.stylesheet(),
});

/**
 * Reads what moved: how the program's texts now stand told, with nothing built (a build is the
 * page's to ask for); where one of them or a file a page may edit moved, the pages and their
 * language servers told so, once for both; each changed panel told.
 */
async function toldMoved(parts: {
  readonly session: Session;
  readonly builds: ProjectBuilds;
  readonly edits: ProjectEdits;
  readonly language: Pick<LanguageServed, 'filesChanged'>;
  readonly panels: Panels;
}): Promise<void> {
  const { session } = parts;
  const isProgramMoved = session.textsRead(parts.builds.texts());
  // Both asked: each keeps how the disk stood as it last looked.
  const isOwnMoved = parts.edits.moved();
  if (isProgramMoved || isOwnMoved) {
    session.changed({ kind: 'disk' });
    parts.language.filesChanged();
  }
  for (const panel of await parts.panels.changed()) {
    session.changed({ kind: 'panel', panel });
  }
}

/** Lists in `panels` each panel a stand-in of `session` tells of; what stops it. */
const panelsListed = (session: Session, panels: Panels): (() => void) =>
  session.listen(undefined, (event) => {
    if (event.kind === 'standIn') {
      for (const { id, page } of event.panels) {
        panels.listed(panelKey(event.standIn, id), page);
      }
    }
  });

/** Starts the playground of a project; its server, listening. */
export async function startedPlayground(given: DevPlayground): Promise<Listening> {
  const builds = new ProjectBuilds(given.program, given.files, given.sideRunner);
  const outputs = pageOutputsIn(given.page);
  const panels = new Panels(outputs, pageTextsIn(given.page));
  const edits = new ProjectEdits(builds);
  const session = sessionOf(given, builds, edits);
  const language = languageServed(() =>
    servedProjects(builds.root, { files: given.files, sideRunner: given.sideRunner }),
  );
  const stopListening = panelsListed(session, panels);

  const settling = settled(() => {
    moved().catch((error: unknown) => given.failed(thrownMessage(error)));
  });
  const watched = new WatchedFolders(builds.root, settling.touch);
  const watchRead = async () => watched.watching([...builds.paths, ...(await panels.read())]);

  const moved = async () => {
    await toldMoved({ session, builds, edits, language, panels });
    await watchRead();
  };

  function stop(): void {
    settling.stop();
    watched.close();
    stopListening();
    language.close();
    session.close();
  }

  /** The first build, the files watched, and the server over them, listening. */
  const listening = async () => {
    await built(session, builds);
    await moved();
    return playgroundServer(
      {
        session,
        language,
        panels: watchedPanels(panels, watchRead),
        page: { folder: given.page, outputs },
        token: projectToken(builds.root, given.tokens),
      },
      given.port,
    );
  };
  // Whatever fails before a server listens, what was started by then is let go of: a watch or a
  // runner left would keep the process alive with nothing to serve.
  const server = await listening().catch((error: unknown) => {
    stop();
    throw error;
  });
  return {
    address: server.address,
    close: async () => {
      stop();
      await server.close();
    },
  };
}
