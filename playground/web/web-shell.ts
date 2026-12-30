/**
 * A page's playground with no frame around it (docs/arch/playground.md): the session's
 * worker, the transport and view over its messages, the editor on its language server, and which
 * example is open. `createPlayground` renders a frame over one; a test drives one directly.
 *
 * - **A build follows the edits:** after each pause in typing the session is asked to build the
 *   document's version. What was typed is kept for a reload as it is typed, on no timer
 *   (examples/kept-code.ts).
 * - **Another example asks first** when the code was edited: `choose` then only notes what is
 *   asked, and `answer` replaces the code or leaves it. Replacing is the editor's own edit, so the
 *   server and the build get the example's text as they get any other.
 * - **A source line gone to is shown in the editor,** another file's read only, and the editor
 *   follows what the page looks at, the run's marks on its lines (source-lines.ts).
 * - **Breakpoints are the session's,** drawn and pressed in the editor (editor/breakpoints-in-editor.ts); the
 *   page keeps them with the code, since a reload begins another session.
 * - **A reload opens what was open,** its text as it was left; an example the page no longer
 *   offers is forgotten.
 * - The state is a store, as the view is: `get` gives the same object until it changes.
 */

import { panelKey, stored, type View, viewOf } from '@istalang/ista/playground';
import type { LoadPanel, PanelModule } from '../kit/panel.ts';
import { breakpointsInEditor } from './editor/breakpoints-in-editor.ts';
import { type IstaEditor, istaEditor } from './editor/ista-editor.ts';
import { type Example, hostsOf } from './examples/examples.ts';
import {
  browserStorage,
  type CodeStorage,
  type KeptCode,
  keepCode,
  readKeptCode,
} from './examples/kept-code.ts';
import { type BundledModules, heldAt } from './held-modules.ts';
import type { SessionOpening } from './session/session-messages.ts';
import { workerTransport } from './session/worker-transport.ts';
import { programDocument, programModule } from './session/workspace-document.ts';
import { type RunInEditor, runInEditor } from './source-lines.ts';

/** What a page gives its playground. */
export interface WebShellOptions {
  /** The examples offered, the first opened where nothing was kept. */
  readonly examples: readonly [Example, ...Example[]];
  /** A new worker running the page's session (session/session-host.ts). */
  readonly session: () => Worker;
  /** Each panel's module, by its page's address. */
  readonly panels?: BundledModules<PanelModule<never>>;
  /** Where the code is kept across a reload: the browser's own, unless a test gives another. */
  readonly storage?: CodeStorage;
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
  /**
   * The path of the file the editor shows read only in place of the program, a source line of it
   * gone to; undefined while it shows the program.
   */
  readonly reading: {
    readonly get: () => string | undefined;
    readonly subscribe: (changed: () => void) => () => void;
  };
  /** Shows the program in the editor again. */
  readonly showProgram: () => void;
  /** The run in the editor: the code shown as the page looks at it, and whose file that is. */
  readonly inEditor: Pick<RunInEditor, 'look' | 'module'>;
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

/** How long after the last edit a build is asked for, in milliseconds. */
const buildAfter = 300;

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
 * Calls `paused` once the editor's text has stood unchanged for a moment after an edit; `forget`
 * drops a pause on its way, and `stop` ends the listening too.
 */
function pauseAfterEdits(editor: IstaEditor, paused: () => void) {
  let pending: ReturnType<typeof setTimeout> | undefined;
  const forget = () => clearTimeout(pending);
  const stopListening = editor.onChange(() => {
    forget();
    pending = setTimeout(paused, buildAfter);
  });
  return {
    forget,
    stop: () => {
      forget();
      stopListening();
    },
  };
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
 * edit of it: `isEdited` is asked of its text.
 *
 * Openings run one after another, each pick in its turn, so the last one picked is the one open
 * at the end; a pick is compared with the example on its way, never with the one still shown.
 */
function exampleChoice(
  examples: readonly Example[],
  first: Example,
  isEdited: (text: string) => boolean,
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
      if (isEdited(chosen.get().open.text)) {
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

/** An editor of the page's program, in an element of its own that fills where it is placed. */
function editorIn(text: string, language: MessagePort) {
  const place = document.createElement('div');
  place.className = 'h-full min-h-0 w-full';
  return { place, editor: istaEditor(place, { document: programDocument, text, language }) };
}

/** What opening an example does to the session of `view` and to the code in `editor`. */
const openingIn = ({
  view,
  editor,
  build,
  forget,
  keep,
}: {
  readonly view: View;
  readonly editor: IstaEditor;
  readonly build: () => Promise<unknown>;
  /** Drops the build a pause in typing is about to ask. */
  readonly forget: () => void;
  readonly keep: () => void;
}): Opening => ({
  told: async ({ id }) => {
    // Before the session is told: a pause on its way would build the code being replaced
    // with the new example's host modules.
    forget();
    return (await view.send({ kind: 'example', id })).kind === 'done';
  },
  replaced: ({ text }) => {
    // Another program: no line of the last one's is stopped at.
    view.send({ kind: 'breakpoints', at: [], on: true });
    editor.replace(text);
    // Kept here too: an example whose text is the code as it stands changes nothing to hear.
    keep();
    forget();
    return build();
  },
});

/**
 * Keeps the code of `editor` in `storage` as it is typed, a reload coming before any pause, and the
 * breakpoints with it, which are drawn there; `keep` keeps it as it stands. `left` is how it was
 * left before a reload.
 */
function codeKept(
  storage: CodeStorage,
  left: KeptCode | undefined,
  {
    view,
    editor,
    open,
    module,
    build,
  }: {
    readonly view: View;
    readonly editor: IstaEditor;
    /** The example open, by its id. */
    readonly open: () => string;
    readonly module: RunInEditor['module'];
    readonly build: () => Promise<unknown>;
  },
) {
  const keep = () =>
    keepCode(storage, { example: open(), text: editor.text(), breakpoints: stops.kept() });
  const stops = breakpointsInEditor(view, editor, { module, build, moved: keep });
  const stopListening = editor.onChange(keep);
  if (left?.breakpoints !== undefined) {
    // Before the first build, whenever one works: they are of the text as it was left.
    view.send({
      kind: 'breakpoints',
      ...left.breakpoints,
      texts: { [programModule]: left.text },
    });
  }
  return {
    keep,
    stop: () => {
      stopListening();
      stops.stop();
    },
  };
}

/** A playground of `options`, its editor's element not yet placed. */
export function webShell({
  examples,
  session,
  panels = {},
  storage = browserStorage(),
}: WebShellOptions): WebShell {
  const kept = readKeptCode(storage);
  const first = examples.find((each) => each.id === kept?.example) ?? examples[0];
  const worker = session();
  const language = openedSession(worker, examples, first);
  const view = viewOf(workerTransport(worker));
  const left = kept?.example === first.id ? kept : undefined;
  const { place, editor } = editorIn(left?.text ?? first.text, language);
  const build = () => view.send({ kind: 'build', version: editor.version() });
  const pause = pauseAfterEdits(editor, build);
  const { chosen, choose, answer } = exampleChoice(
    examples,
    first,
    (itsText) => editor.text() !== itsText,
    openingIn({ view, editor, build, forget: pause.forget, keep: () => keep() }),
  );
  const inEditor = runInEditor(view, editor);
  const { keep, stop: stopKeeping } = codeKept(storage, left, {
    view,
    editor,
    open: () => chosen.get().open.id,
    module: inEditor.module,
    build,
  });
  build();

  return {
    view,
    editor: place,
    reading: { get: editor.reading, subscribe: editor.onReading },
    showProgram: editor.showProgram,
    inEditor,
    loadPanel: panelLoader(view, panels),
    examples,
    chosen: { get: chosen.get, subscribe: chosen.subscribe },
    choose,
    answer,
    dispose: () => {
      pause.stop();
      stopKeeping();
      inEditor.stop();
      chosen.clear();
      view.close();
      editor.dispose();
      worker.terminate();
    },
  };
}
