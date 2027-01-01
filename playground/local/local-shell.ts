/**
 * `ista dev`'s page as a frame holds it (docs/arch/playground.md, Editing): the editor either
 * shell has (../editor/page-code.ts) over the project's own files as the disk holds them, on the
 * language server the dev server runs, with what is typed kept beside the disk's (disk-edits.ts).
 *
 * - **The disk is asked again whenever the session says it moved** (the `disk` event, of the
 *   program's files and of every file the page may edit): which files there are, and each text.
 * - **A library's file is the build's reading** (`source`), so it is read again once another
 *   build was made, and never edited.
 * - **Which files there are is the disk's:** the page makes, renames and deletes none.
 * - **Leaving the page asks first while a file is unsaved** (leaving-asked.ts).
 */

import {
  type LanguageLink,
  type ProjectOnDisk,
  resultOf,
  thrownMessage,
  type View,
} from '@istalang/ista/playground';
import { editor as monacoEditor, Uri } from 'monaco-editor';
import { breakpointsInEditor } from '../editor/breakpoints/breakpoints-in-editor.ts';
import { documentAddresses } from '../editor/document-addresses.ts';
import type { EditorHeld } from '../editor/editor-place.tsx';
import { type ClientTransport, portTransport } from '../editor/language/language-client.ts';
import { type PageCode, pageCode } from '../editor/page-code.ts';
import type { EditedSource } from '../frame/frame.tsx';
import { DiskEdits, type EditedTexts } from './disk-edits.ts';
import { leavingAsked } from './leaving-asked.ts';

/** `ista dev`'s page, as a frame and its entry hold it. */
export interface LocalShell
  extends EditorHeld,
    Pick<EditedSource, 'files' | 'open' | 'look' | 'save'>,
    Pick<DiskEdits, 'unsaved' | 'asked'> {
  readonly dispose: () => void;
}

/** The text the page holds of the document at `uri`, as a link says it again to a server. */
export const documentText = (uri: string): string | undefined =>
  monacoEditor.getModel(Uri.parse(uri))?.getValue();

/**
 * Monaco's transport over `link`. What it keeps of a connection (its state, its one listener) is
 * its own transport's over a channel that carries the server's messages alone: what the client
 * says goes to the link in the same turn, as the link reads the documents open off it.
 */
function linkTransport(link: LanguageLink): ClientTransport {
  const { port1, port2 } = new MessageChannel();
  const inner = portTransport(port1);
  link.listen((message) => port2.postMessage(message));
  return {
    get state() {
      return inner.state;
    },
    toString: () => inner.toString(),
    setListener: (listener) => inner.setListener(listener),
    send: (message) => {
      link.send(message);
      return Promise.resolve();
    },
  };
}

/**
 * Calls `ask` whenever `view` says the disk moved or another build was made, one asking at a
 * time, `failed` told why one threw; what stops it.
 */
function askedAsDiskMoves(
  view: View,
  ask: () => Promise<void>,
  failed: (why: string) => void,
): () => void {
  const stands = () => `${view.get().disk} ${view.get().build?.latest}`;
  let told = stands();
  let asking: Promise<void> | undefined;
  let isAskedAgain = false;
  const asked = (): void => {
    if (asking !== undefined) {
      isAskedAgain = true;
      return;
    }
    asking = ask()
      .catch((error: unknown) => failed(thrownMessage(error)))
      .then(() => {
        asking = undefined;
        if (isAskedAgain) {
          isAskedAgain = false;
          asked();
        }
      });
  };
  // At once too: the disk may have moved since the project was first listed.
  asked();
  return view.subscribe(() => {
    if (stands() !== told) {
      told = stands();
      asked();
    }
  });
}

/** The project as the server of `view` lists it, asked again as the session is heard of until it answers. */
export async function projectListed(view: View): Promise<ProjectOnDisk> {
  const answer = await view.send({ kind: 'files' }).catch(() => undefined);
  const listed = answer && resultOf(answer);
  if (listed !== undefined) {
    return listed;
  }
  await new Promise<void>((resolve) => {
    const stop = view.subscribe(() => {
      stop();
      resolve();
    });
  });
  return projectListed(view);
}

/** The project's files as the page holds them: its documents, one the disk lost closed with its tab. */
const textsOf = ({ project, open }: Pick<PageCode, 'project' | 'open'>): EditedTexts => ({
  asHeld: (text) => {
    // A document of no address reads it as the project's own would, and is gone at once.
    const read = monacoEditor.createModel(text);
    const held = read.getValue();
    read.dispose();
    return held;
  },
  held: () => project.held().files,
  put: project.put,
  drop: (path) => {
    open.close(path);
    project.remove(path);
  },
  onChange: project.onChange,
});

/** The page of the project `disk` lists, over `view`, its editor on the server behind `link`. */
export function localShell(view: View, disk: ProjectOnDisk, link: LanguageLink): LocalShell {
  /** The project's own files, as the disk last listed them. */
  let own: ReadonlySet<string> = new Set(Object.keys(disk.files));
  const code = pageCode({
    view,
    held: { files: {}, folders: [] },
    main: disk.main,
    addresses: documentAddresses(disk.root),
    isOwn: (file) => own.has(file),
    language: linkTransport(link),
  });
  const { project, open, shown } = code;
  const edits = new DiskEdits(textsOf(code), view.send);
  edits.read(disk.files);
  const stops = breakpointsInEditor(view, {
    project,
    left: undefined,
    open,
    editor: shown,
    moved: () => undefined,
  });
  let attempt = view.get().build?.latest;
  const stopAsking = askedAsDiskMoves(
    view,
    async () => {
      const heard = edits.listing();
      const now = resultOf(await view.send({ kind: 'files' }));
      if (now !== undefined) {
        own = new Set(Object.keys(now.files));
        heard(now.files);
      }
      const { latest } = view.get().build ?? {};
      if (latest !== attempt) {
        attempt = latest;
        shown.forgetOthers();
      }
    },
    code.unread,
  );
  const stopAskingToLeave = leavingAsked(edits.unsaved);
  return {
    view,
    editor: code.editor,
    onUnread: code.onUnread,
    files: project,
    open,
    look: code.look,
    save: (file) => edits.save(file),
    unsaved: edits.unsaved,
    asked: edits.asked,
    dispose: () => {
      for (const done of [stopAsking, stopAskingToLeave, stops.stop, () => edits.stop()]) {
        done();
      }
      link.close();
      code.dispose();
    },
  };
}
