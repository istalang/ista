/**
 * A page's playground with no frame around it (docs/arch/playground.md): the session's
 * worker, the transport and view over its messages, the project's files as the editor's documents
 * on its language server, the tabs open over them, and which example is open. `createPlayground` renders a frame over one; a test drives one directly.
 *
 * - **An edit builds nothing:** a build is made as the page opens, as another example is opened,
 *   and when the person asks for one (the frame's Build). Each is of the texts as the page has
 *   them then: the `build` command leaves here with how many changes the editor sent
 *   (`LanguageClient.changes`), whoever sent it. What was typed is kept for a reload as it is
 *   typed, on no timer (examples/kept-code.ts).
 * - **Another example asks first** when the code was edited: `choose` then only notes what is
 *   asked, and `answer` replaces the project or leaves it. Replacing is the editor's own edit, so
 *   the server gets the example's files as it gets any other, and the build after it is of them.
 * - **The code follows what the page looks at** (../frame/code/code-followed.ts), a library's file
 *   opened read only, the run's marks on the lines shown (editor/editor-marks.ts).
 * - **Breakpoints are the session's,** drawn and pressed in the editor
 *   (editor/breakpoints/breakpoints-in-editor.ts); the page keeps them with the code, since a
 *   reload begins another session.
 * - **A reload opens the project as it was left,** at its program; an example the page no longer
 *   offers is forgotten.
 * - The state is a store, as the view is: `get` gives the same object until it changes.
 */

import { listeners, panelKey, stored, type View, viewOf } from '@istalang/ista/playground';
import { codeFollowed } from '../frame/code/code-followed.ts';
import type { CodeLooked } from '../frame/code/code-looked.ts';
import type { ProjectFiles } from '../frame/code/project-files.ts';
import { browserStorage, type KeepingStorage } from '../frame/layout/browser-storage.ts';
import { type MainOpen, mainOpen } from '../frame/places/main/main-open.ts';
import type { LoadPanel, PanelModule } from '../kit/panel.ts';
import { sourceRead } from '../view/build/source-read.ts';
import { breakpointsInEditor } from './editor/breakpoints/breakpoints-in-editor.ts';
import { editorMarks } from './editor/editor-marks.ts';
import { languageClient } from './editor/language/language-client.ts';
import { type ProjectHeld, projectDocuments } from './editor/project-documents.ts';
import { type ShownFrom, shownFile } from './editor/shown-file.ts';
import { type Example, hostsOf } from './examples/examples.ts';
import { type KeptCode, keepCode, readKeptCode } from './examples/kept-code.ts';
import { type BundledModules, heldAt } from './held-modules.ts';
import type { SessionOpening } from './session/session-messages.ts';
import { workerTransport } from './session/worker-transport.ts';
import { fileOfDocument, outsideProject, projectOf } from './session/workspace-document.ts';

/** What a page gives its playground. */
export interface WebShellOptions {
  /** The examples offered, the first opened where nothing was kept. */
  readonly examples: readonly [Example, ...Example[]];
  /** A new worker running the page's session (session/session-host.ts). */
  readonly session: () => Worker;
  /** Each panel's module, by its page's address. */
  readonly panels?: BundledModules<PanelModule<never>>;
  /** Where the code is kept across a reload: the browser's own, unless a test gives another. */
  readonly storage?: KeepingStorage;
}

/** Which example is open, and which one is asked for while the edited code awaits an answer. */
interface ExampleChosen {
  readonly open: Example;
  readonly asked: Example | undefined;
}

/** A page's playground, as a frame and a test hold it. */
export interface WebShell {
  readonly view: View;
  /** The editor's element, placed by whoever renders the shell (editor/editor-place.tsx). */
  readonly editor: HTMLElement;
  /** Tells `heard` why a file shown could not be read, each time one is not; what stops it. */
  readonly onUnread: (heard: (why: string) => void) => () => void;
  /** The project's files, which the page lists and changes. */
  readonly files: ProjectFiles;
  /** The tabs open over the code; the editor shows the one shown. */
  readonly open: MainOpen;
  /** Shows the code as the page looks at it: its marks, and the line it stands on. */
  readonly look: (code: CodeLooked) => void;
  readonly loadPanel: LoadPanel;
  readonly examples: readonly Example[];
  readonly chosen: {
    readonly get: () => ExampleChosen;
    readonly subscribe: (changed: () => void) => () => void;
  };
  /** Opens the example `id`; asks first when the code was edited. */
  readonly choose: (id: string) => void;
  /** Answers what `choose` asked: replace the edited code with the example asked for, or keep it. */
  readonly answer: (replace: boolean) => void;
  readonly dispose: () => void;
}

/** The session's worker opened for `examples`, with the editor's end of its language server. */
function openedSession(worker: Worker, examples: readonly Example[], first: Example): MessagePort {
  const language = new MessageChannel();
  const opening: SessionOpening = {
    kind: 'open',
    language: language.port2,
    examples: Object.fromEntries(
      examples.map((each) => [each.id, { hosts: hostsOf(each), files: each.files ?? {} }]),
    ),
    example: first.id,
  };
  worker.postMessage(opening, [language.port2]);
  return language.port1;
}

/**
 * Loads the module of the panel `key` from `panels`, the page's own: the panel is the one a
 * stand-in of `view` lists, and its module is held at the page it lists.
 *
 * The attempt is not read: a page's panels are its bundle's, which no file's change replaces
 * while the page stands, so no attempt has a newer module. Loading a panel again asks the bundle
 * again, which answers a module that failed to load, and draws the panel anew from the module
 * it has, which answers one that threw as it drew.
 */
const panelLoader =
  (view: View, panels: BundledModules<PanelModule<never>>): LoadPanel =>
  (key) => {
    const listed = [...view.get().standIns.values()]
      .flatMap(({ standIn, panels: its }) => its.map((panel) => ({ standIn, ...panel })))
      .find(({ standIn, id }) => panelKey(standIn, id) === key);
    const held = listed && heldAt(panels, listed.page);
    return (
      held?.() ??
      Promise.reject(
        new Error(
          listed === undefined
            ? `No stand-in lists the panel ${key}.`
            : `This page holds no panel at ${listed.page}.`,
        ),
      )
    );
  };

/**
 * `view`, each build asked through it being of the texts as the page has them: the command
 * leaves with how many `changes` the editor sent, which the session waits for, as nothing else
 * orders the editor's channel against the session's.
 */
function buildingAsEdited(view: View, changes: () => Promise<number>): View {
  return {
    ...view,
    send: async (command) =>
      view.send(command.kind === 'build' ? { ...command, version: await changes() } : command),
  };
}

/** The project an example opens with. */
const heldOf = (example: Example): ProjectHeld => ({ files: projectOf(example), folders: [] });

/** Whether `held` is the project of `example` no more: a text, or which files or folders there are. */
function isEditedOf(held: ProjectHeld, example: Example): boolean {
  const { files } = heldOf(example);
  const paths = Object.keys(files);
  return (
    held.folders.length > 0 ||
    Object.keys(held.files).length !== paths.length ||
    paths.some((path) => held.files[path] !== files[path])
  );
}

/** What opening an example does, in order: the session told, then the code replaced. */
interface Opening {
  /** Tells the session, which may refuse. */
  readonly told: (example: Example) => Promise<boolean>;
  /** Replaces the code by the example's; the example is the one open as it runs. */
  readonly replaced: (example: Example) => Promise<unknown>;
}

/**
 * Which example is open, and the question asked before another replaces edited code. The
 * example open is the one the code was last replaced by, set as it is replaced, so an edit is an
 * edit of it: `isEdited` is asked of it.
 *
 * Openings run one after another, each pick in its turn, so the last one picked is the one open
 * at the end; a pick is compared with the example on its way, never with the one still shown.
 */
function exampleChoice(
  examples: readonly Example[],
  first: Example,
  isEdited: (example: Example) => boolean,
  opening: Opening,
) {
  const chosen = stored<ExampleChosen>({ open: first, asked: undefined });
  /** The example open once every opening on its way is over. */
  let coming = first;
  let openings: Promise<unknown> = Promise.resolve();
  const opened = async (example: Example) => {
    if (await opening.told(example)) {
      chosen.set({ open: example, asked: undefined });
      await opening.replaced(example);
    } else {
      chosen.set({ open: chosen.get().open, asked: undefined });
    }
  };
  const open = (example: Example) => {
    coming = example;
    // An opening that failed leaves the example that was open, which is then the one coming.
    openings = openings.then(() => opened(example)).catch(() => undefined);
    openings = openings.then(() => {
      coming = coming === example ? chosen.get().open : coming;
    });
  };
  return {
    chosen,
    choose: (id: string) => {
      const example = examples.find((each) => each.id === id);
      if (example === undefined || example === coming) {
        return;
      }
      if (isEdited(chosen.get().open)) {
        chosen.set({ open: chosen.get().open, asked: example });
      } else {
        open(example);
      }
    },
    answer: (replace: boolean) => {
      const { open: current, asked } = chosen.get();
      if (asked !== undefined && replace) {
        open(asked);
      } else {
        chosen.set({ open: current, asked: undefined });
      }
    },
  };
}

/**
 * The code of a page: its project's files as documents, `held` first, the tabs over them, and the
 * editor showing the one shown, in an element of its own that fills where it is placed.
 */
function codeIn(
  held: ProjectHeld,
  language: MessagePort,
  textOf: (file: string) => string | undefined,
  reading: Pick<ShownFrom, 'read' | 'unread'>,
) {
  const textAt = (address: string) => textOf(fileOfDocument(address));
  const project = projectDocuments(held);
  const open = mainOpen(project.main);
  const place = document.createElement('div');
  place.className = 'h-full min-h-0 w-full';
  const editor = shownFile({ place, project, open, textAt, ...reading });
  // After the documents: the client syncs those there are as it starts.
  return { project, open, place, editor, client: languageClient(language, textAt) };
}

type CodeIn = ReturnType<typeof codeIn>;

/** Has the code follow what `view` looks at, the run's marks on the file shown. */
function followed(view: View, { open, editor }: Pick<CodeIn, 'open' | 'editor'>) {
  const marks = editorMarks(view, open, editor);
  const follow = codeFollowed(view, open, {
    goTo: (_file, { line, column }, focus) => editor.goTo({ lineNumber: line, column }, focus),
    isTypedIn: editor.isTypedIn,
  });
  return {
    look: (code: CodeLooked) => {
      follow(code);
      marks.look(code);
    },
    stop: marks.stop,
  };
}

/**
 * Keeps the code of a page in `storage`, the breakpoints with it: every change as it is made, since a
 * reload may come at any moment. `left` is how it was left before a reload.
 */
function codeKept(
  storage: KeepingStorage,
  left: KeptCode | undefined,
  view: View,
  {
    project,
    open,
    editor,
    example,
  }: Pick<CodeIn, 'project' | 'open' | 'editor'> & {
    /** The example open, by its id. */
    readonly example: () => string;
  },
) {
  const keep = () =>
    keepCode(storage, { example: example(), ...project.held(), breakpoints: stops.kept() });
  const stops = breakpointsInEditor(view, {
    project,
    left,
    open,
    editor,
    moved: keep,
  });
  const stopListening = project.onChange(keep);
  return {
    /** The project's files as the page changes them, each file's breakpoints going with it. */
    files: {
      ...project,
      rename: (from, to) => {
        stops.renamed(from, to);
        project.rename(from, to);
      },
      remove: (path) => {
        stops.removed(path);
        project.remove(path);
      },
    } satisfies ProjectFiles,
    stop: () => {
      stopListening();
      stops.stop();
    },
  };
}

/** The example a page opens with, and its code as `storage` keeps it; none kept opens the first. */
function leftIn(storage: KeepingStorage, examples: WebShellOptions['examples']) {
  const kept = readKeptCode(storage);
  const first = examples.find((each) => each.id === kept?.example) ?? examples[0];
  return { first, left: kept?.example === first.id ? kept : undefined };
}

/** A playground of `options`, its editor's element not yet placed. */
export function webShell({
  examples,
  session,
  panels = {},
  storage = browserStorage(),
}: WebShellOptions): WebShell {
  const { first, left } = leftIn(storage, examples);
  const worker = session();
  const unread = listeners<[why: string]>();
  const language = openedSession(worker, examples, first);
  const view = buildingAsEdited(viewOf(workerTransport(worker)), () => code.client.changes());
  const code = codeIn(
    left ?? heldOf(first),
    language,
    // Of the packages the project links alone: a file of its own that is no more has no text left.
    (file) => heldAt(outsideProject(choice.chosen.get().open.files), file),
    { read: async (file) => (await sourceRead(view, file)).text, unread: unread.tell },
  );
  const { project, open, editor } = code;
  const build = () => view.send({ kind: 'build' });
  const choice = exampleChoice(examples, first, (each) => isEditedOf(project.held(), each), {
    told: async ({ id }) => (await view.send({ kind: 'example', id })).kind === 'done',
    replaced: (example) => {
      // Another program: no line of the last one's is stopped at.
      view.send({ kind: 'breakpoints', at: [], on: true });
      project.replace(heldOf(example));
      editor.forgetOthers();
      open.only(project.main);
      return build();
    },
  });
  const { files, stop: stopKeeping } = codeKept(storage, left, view, {
    ...code,
    example: () => choice.chosen.get().open.id,
  });
  const { look, stop } = followed(view, code);
  build();

  return {
    view,
    editor: code.place,
    onUnread: unread.listen,
    files,
    open,
    look,
    loadPanel: panelLoader(view, panels),
    examples,
    ...choice,
    dispose: () => {
      for (const done of [stopKeeping, stop, choice.chosen.clear, view.close]) {
        done();
      }
      editor.dispose();
      project.dispose();
      worker.terminate();
    },
  };
}
