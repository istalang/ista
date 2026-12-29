/**
 * A page's playground with no frame around it (docs/work/playground/design.md §3): the session's
 * worker, the transport and view over its messages, the editor on its language server, and which
 * example is open. `createPlayground` renders a frame over one; a test drives one directly.
 *
 * - **A build follows the edits:** after each pause in typing the session is asked to build the
 *   document's version, and what was typed is kept for a reload (examples/kept-code.ts).
 * - **Another example asks first** when the code was edited: `choose` then only notes what is
 *   asked, and `answer` replaces the code or leaves it. Replacing is the editor's own edit, so the
 *   server and the build get the example's text as they get any other.
 * - **A reload opens what was open,** its text as it was left; an example the page no longer
 *   offers is forgotten.
 * - The state is a store, as the view is: `get` gives the same object until it changes.
 */

import {
  type HostAddress,
  panelKey,
  rootHost,
  stored,
  type View,
  viewOf,
} from '@istalang/ista/playground';
import { type IstaEditor, istaEditor } from './editor/ista-editor.ts';
import type { Example } from './examples/examples.ts';
import { type CodeStorage, keepCode, readKeptCode } from './examples/kept-code.ts';
import type { LoadPanel } from './frame/frame-seam.ts';
import { type BundledModules, heldAt } from './held-modules.ts';
import type { SessionOpening } from './session/session-messages.ts';
import { workerTransport } from './session/worker-transport.ts';
import { programDocument } from './session/workspace-document.ts';

/** What a page gives its playground. */
export interface WebShellOptions {
  /** The examples offered, the first opened where nothing was kept. */
  readonly examples: readonly [Example, ...Example[]];
  /** A new worker running the page's session (session/session-host.ts). */
  readonly session: () => Worker;
  /** Each panel's module, by its page's address. */
  readonly panels?: BundledModules;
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
  /** The editor's element, placed by whoever renders the shell (frame/editor-place.tsx). */
  readonly editor: HTMLElement;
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
  const hosts: Record<string, readonly HostAddress[]> = Object.fromEntries(
    examples.map((each) => [each.id, each.hosts.map((address) => rootHost(address, address))]),
  );
  const opening: SessionOpening = {
    kind: 'open',
    language: language.port2,
    hosts,
    example: first.id,
  };
  worker.postMessage(opening, [language.port2]);
  return language.port1;
}

/**
 * Loads the module of the panel `key` from `panels`, the page's own: the panel is the one a
 * stand-in of `view` lists, and its module is held at the page it lists.
 */
const panelLoader =
  (view: View, panels: BundledModules): LoadPanel =>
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

/**
 * Which example is open, and the question asked before another replaces edited code: `opening`
 * does the replacing and says whether it did, and `isEdited` says whether the code differs from
 * the example's `text`. An example is open once it replaced the code, never while it is asked for.
 */
function exampleChoice(
  examples: readonly Example[],
  first: Example,
  isEdited: (text: string) => boolean,
  opening: (example: Example) => Promise<boolean>,
) {
  const chosen = stored<ExampleChosen>({ open: first, asked: undefined });
  const open = async (example: Example) => {
    const isOpen = await opening(example).catch(() => false);
    chosen.set({ open: isOpen ? example : chosen.get().open, asked: undefined });
  };
  return {
    chosen,
    choose: (id: string) => {
      const example = examples.find((each) => each.id === id);
      const { open: current } = chosen.get();
      if (example === undefined || example === current) {
        return;
      }
      if (isEdited(current.text)) {
        chosen.set({ open: current, asked: example });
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

/** A playground of `options`, its editor's element not yet placed. */
export function webShell({
  examples,
  session,
  panels = {},
  storage = globalThis.localStorage,
}: WebShellOptions): WebShell {
  const kept = readKeptCode(storage);
  const first = examples.find((each) => each.id === kept?.example) ?? examples[0];
  const worker = session();
  const language = openedSession(worker, examples, first);
  const view = viewOf(workerTransport(worker));
  const place = document.createElement('div');
  place.className = 'h-full min-h-0 w-full';
  const editor = istaEditor(place, {
    document: programDocument,
    text: kept?.example === first.id ? kept.text : first.text,
    language,
  });
  const build = () => view.send({ kind: 'build', version: editor.version() });
  const { chosen, choose, answer } = exampleChoice(
    examples,
    first,
    (text) => editor.text() !== text,
    async (example) => {
      // Before the session is told: a pause on its way would build the code being replaced
      // with the new example's host modules.
      pause.forget();
      const told = await view.send({ kind: 'example', id: example.id });
      if (told.kind === 'refused') {
        return false;
      }
      editor.replace(example.text);
      pause.forget();
      keepCode(storage, { example: example.id, text: example.text });
      await build();
      return true;
    },
  );
  const pause = pauseAfterEdits(editor, () => {
    keepCode(storage, { example: chosen.get().open.id, text: editor.text() });
    build();
  });
  build();

  return {
    view,
    editor: place,
    loadPanel: panelLoader(view, panels),
    examples,
    chosen: { get: chosen.get, subscribe: chosen.subscribe },
    choose,
    answer,
    dispose: () => {
      pause.stop();
      chosen.clear();
      view.close();
      editor.dispose();
      worker.terminate();
    },
  };
}
