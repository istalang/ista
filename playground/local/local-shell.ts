/**
 * `ista dev`'s page as a frame holds it (docs/arch/playground.md, Editing): the editor either
 * shell has (../editor/page-code.ts) over the project's own files as the disk holds them, on the
 * language server the dev server runs, with what is typed kept beside the disk's (disk-edits.ts).
 *
 * - **The disk is asked again whenever the session says the texts moved** (a `build` event, told
 *   at each change under the project): which files there are, and each one's text.
 * - **A library's file is the build's reading** (`source`), so it is read again once another
 *   build was made, and never edited.
 * - **Which files there are is the disk's:** the page makes, renames and deletes none.
 */

import {
  type LanguageLink,
  listeners,
  type ProjectOnDisk,
  resultOf,
  type View,
} from '@istalang/ista/playground';
import { editor as monacoEditor, Uri } from 'monaco-editor';
import { breakpointsInEditor } from '../editor/breakpoints/breakpoints-in-editor.ts';
import { documentAddresses } from '../editor/document-addresses.ts';
import type { EditorHeld } from '../editor/editor-place.tsx';
import { type ClientTransport, portTransport } from '../editor/language/language-client.ts';
import { followed, type PageCode, pageCode } from '../editor/page-code.ts';
import type { EditedSource } from '../frame/frame.tsx';
import { sourceRead } from '../view/build/source-read.ts';
import { DiskEdits, type EditedTexts } from './disk-edits.ts';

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

/** Calls `ask` at once and whenever `view`'s builds are told anew, one asking at a time; what stops it. */
function askedAtEachBuild(view: View, ask: () => Promise<void>): () => void {
  let told = view.get().build;
  let asking: Promise<void> | undefined;
  let isAskedAgain = false;
  const asked = (): void => {
    if (asking !== undefined) {
      isAskedAgain = true;
      return;
    }
    asking = ask()
      .catch(() => undefined)
      .then(() => {
        asking = undefined;
        if (isAskedAgain) {
          isAskedAgain = false;
          asked();
        }
      });
  };
  asked();
  return view.subscribe(() => {
    const { build } = view.get();
    if (build !== told) {
      told = build;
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
  held: () => project.held().files,
  put: project.put,
  drop: (path) => {
    project.remove(path);
    open.close(path);
  },
  onChange: project.onChange,
});

/** The page of the project `disk` lists, over `view`, its editor on the server behind `link`. */
export function localShell(view: View, disk: ProjectOnDisk, link: LanguageLink): LocalShell {
  const unread = listeners<[why: string]>();
  /** The project's own files, as the disk last listed them. */
  let own: ReadonlySet<string> = new Set(Object.keys(disk.files));
  const code = pageCode({
    held: { files: {}, folders: [] },
    main: disk.main,
    addresses: documentAddresses(disk.root),
    isOwn: (file) => own.has(file),
    language: linkTransport(link),
    // The page holds the text of no file but the project's own.
    textOf: () => undefined,
    read: async (file) => (await sourceRead(view, file)).text,
    unread: unread.tell,
  });
  const { project, open, editor } = code;
  const edits = new DiskEdits(textsOf(code), view.send);
  edits.read(disk.files);
  const stops = breakpointsInEditor(view, {
    project,
    left: undefined,
    open,
    editor,
    moved: () => undefined,
  });
  const { look, stop } = followed(view, code);
  let attempt = view.get().build?.latest;
  const stopAsking = askedAtEachBuild(view, async () => {
    const now = resultOf(await view.send({ kind: 'files' }));
    if (now !== undefined) {
      own = new Set(Object.keys(now.files));
      edits.read(now.files);
    }
    const { latest } = view.get().build ?? {};
    if (latest !== attempt) {
      attempt = latest;
      editor.forgetOthers();
    }
  });
  return {
    view,
    editor: code.place,
    onUnread: unread.listen,
    files: project,
    open,
    look,
    save: (file) => edits.save(file),
    unsaved: edits.unsaved,
    asked: edits.asked,
    dispose: () => {
      for (const done of [stopAsking, stop, stops.stop, () => edits.stop(), link.close]) {
        done();
      }
      editor.dispose();
      project.dispose();
    },
  };
}
