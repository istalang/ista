/**
 * The project's files as `ista dev`'s page edits them (docs/arch/playground.md, Editing): the
 * page's text of each beside the disk's, which is the truth. An edit is the page's until it is
 * saved; the disk changes under it whenever the person's own editor writes.
 *
 * - **Unsaved is derived:** a file whose text on the page is another than the disk's text it is
 *   an edit of (`base`). Nothing is flagged, so an edit undone is saved again by itself.
 * - **The disk's change is taken where nothing is lost by it:** a file not edited on the page
 *   takes the disk's text, and goes where the disk lost it. An edited one keeps the page's text,
 *   and the person is asked which stands; kept, the page's is an edit of the disk's new text
 *   from then on, so a save writes it over nothing unseen.
 * - **A save is of one file, as it stands at its turn,** a file's saves one after another: the
 *   server takes it only over the text the page read (`of`), and whatever was typed while it was written is unsaved after it. The
 *   disk read meanwhile holding the very text being written is the save's own doing, no change
 *   of another's to ask about.
 * - **One text is compared, the page's:** a document reads a text its own way (a line's end, a
 *   byte order mark), so what a file is an edit of is the disk's text as the page holds it
 *   (`asHeld`, and `put`'s answer), beside the disk's own digest, never the disk's raw text.
 * - **A listing of the disk is as old as its asking:** one asked before a file's save was
 *   answered knows less of that file than the page does, which holds the digest the save wrote,
 *   so it says nothing of the file when heard (`listing`). Whatever another wrote there since is
 *   in the listing the disk's next change brings.
 * - **A save keeps the byte order mark the disk's text began with:** the page's text never holds
 *   one, and the file differs from it only where the person edited.
 * - No editor is named: the texts are given (`EditedTexts`), the editor's documents on the page,
 *   a map in a test.
 */

import {
  type DiskText,
  type ProjectOnDisk,
  refusalOf,
  resultOf,
  type Store,
  type Stored,
  stored,
  type View,
} from '@istalang/ista/playground';
import type { SourceQuestion } from '../frame/message/message.tsx';

/** The page's texts of the project's files, which whoever holds them gives. */
export interface EditedTexts {
  /** `text` as the page holds a file of it, which nothing is put by. */
  readonly asHeld: (text: string) => string;
  /** Each file's text as the page has it. */
  readonly held: () => Readonly<Record<string, string>>;
  /**
   * The file at `path` holds `text`: made where the page has none, never a person's edit. The
   * text as the page then holds it.
   */
  readonly put: (path: string, text: string) => string;
  /** The page has the file at `path` no more. */
  readonly drop: (path: string) => void;
  /** Calls `changed` after each change to a text or to which files there are; what stops it. */
  readonly onChange: (changed: () => void) => () => void;
}

/** What the page says of the file at `path`, edited here and changed there. */
const conflictWords = (path: string, theirs: DiskText | undefined): string =>
  theirs === undefined
    ? `${path} is no longer a file of the project on the disk, and you edited it here.`
    : `${path} changed on the disk while you edited it here.`;

/** The mark a file may begin with, which no document holds. */
const byteOrderMark = '\uFEFF';

const sameText = (one: DiskText | undefined, other: DiskText | undefined): boolean =>
  one?.digest === other?.digest;

/** A project's files edited on the page, beside the disk's: the edits of `texts`, saved through `send`. */
export class DiskEdits {
  readonly #texts: EditedTexts;
  readonly #send: View['send'];
  /** The disk's text each file on the page is an edit of; none for one the disk had lost. */
  readonly #base = new Map<string, DiskText | undefined>();
  /** The disk's text of each file it changed while the page's was edited: not yet answered. */
  readonly #theirs = new Map<string, DiskText | undefined>();
  /** The files whose text on the disk begins with a byte order mark. */
  readonly #marked = new Set<string>();
  /** The page's text of each file being written. */
  readonly #saving = new Map<string, string>();
  /** How many saves were answered, and the count as each file's last was. */
  #saves = 0;
  readonly #savedAt = new Map<string, number>();
  /** Each file's last save asked for, over once it was answered. */
  readonly #turns = new Map<string, Promise<void>>();
  readonly #unsaved: Store<ReadonlySet<string>> = stored<ReadonlySet<string>>(new Set());
  readonly #asked: Store<SourceQuestion | undefined> = stored<SourceQuestion | undefined>(
    undefined,
  );
  readonly #stopListening: () => void;

  constructor(texts: EditedTexts, send: View['send']) {
    this.#texts = texts;
    this.#send = send;
    this.#stopListening = texts.onChange(() => this.#derive());
  }

  /** The files edited and not saved. */
  get unsaved(): Stored<ReadonlySet<string>> {
    return this.#unsaved;
  }

  /** What is asked of a file the disk changed while it was edited; none while no such file is. */
  get asked(): Stored<SourceQuestion | undefined> {
    return this.#asked;
  }

  /** The disk's `text` of `path` stands on the page from now on. */
  #take(path: string, text: DiskText | undefined): void {
    this.#theirs.delete(path);
    this.#noteMark(path, text);
    if (text === undefined) {
      this.#base.delete(path);
      this.#texts.drop(path);
    } else {
      this.#base.set(path, { text: this.#texts.put(path, text.text), digest: text.digest });
    }
  }

  /** The page's text of `path` is an edit of the disk's `text` from now on, whatever it was one of. */
  #rebase(path: string, text: DiskText | undefined): void {
    this.#theirs.delete(path);
    this.#noteMark(path, text);
    this.#base.set(path, text && { text: this.#texts.asHeld(text.text), digest: text.digest });
  }

  /** Whether the disk's `text` of `path` begins with a byte order mark, kept for its saves. */
  #noteMark(path: string, text: DiskText | undefined): void {
    if (text?.text.startsWith(byteOrderMark) === true) {
      this.#marked.add(path);
    } else {
      this.#marked.delete(path);
    }
  }

  #derive(): void {
    const held = this.#texts.held();
    const edited = Object.keys(held).filter((path) => held[path] !== this.#base.get(path)?.text);
    const before = this.#unsaved.get();
    if (edited.length !== before.size || edited.some((path) => !before.has(path))) {
      this.#unsaved.set(new Set(edited));
    }
    const [conflict] = this.#theirs;
    const words = conflict && conflictWords(...conflict);
    if (words !== this.#asked.get()?.words) {
      this.#asked.set(conflict && this.#questionOf(...conflict));
    }
  }

  /**
   * The question of `path`, whose text on the disk is `text` now, and its two answers. An answer
   * reads the disk's text as it stands when pressed: the disk may change again while it is asked.
   */
  #questionOf(path: string, text: DiskText | undefined): SourceQuestion {
    const answered = (answer: (theirs: DiskText | undefined) => void) => () => {
      answer(this.#theirs.get(path));
      this.#derive();
    };
    return {
      words: conflictWords(path, text),
      actions: [
        {
          title: text === undefined ? 'Discard my edits' : 'Load the disk’s',
          tone: 'fail',
          press: answered((theirs) => this.#take(path, theirs)),
        },
        {
          title: 'Keep mine',
          tone: 'plain',
          press: answered((theirs) => this.#rebase(path, theirs)),
        },
      ],
    };
  }

  /**
   * The disk is asked for its files now: what takes them as that listing holds them, whenever
   * it is heard.
   */
  listing(): (disk: ProjectOnDisk['files']) => void {
    const asked = this.#saves;
    return (disk) => this.#read(disk, (path) => (this.#savedAt.get(path) ?? 0) > asked);
  }

  /** Takes the files as the disk holds them now: a listing asked and heard at once. */
  read(disk: ProjectOnDisk['files']): void {
    this.listing()(disk);
  }

  /** Takes the files as `disk` lists them, but each the page `knowsBetter`. */
  #read(disk: ProjectOnDisk['files'], knowsBetter: (path: string) => boolean): void {
    const held = this.#texts.held();
    const paths = new Set([...Object.keys(disk), ...this.#base.keys()]);
    for (const path of [...paths].filter((each) => !knowsBetter(each))) {
      const [there, read] = [disk[path], this.#base.get(path)];
      const isUnedited = held[path] === read?.text;
      const theirs = there && this.#texts.asHeld(there.text);
      const isPages = [held[path], this.#saving.get(path)].includes(theirs);
      if (!this.#base.has(path) || (isUnedited && !sameText(there, read))) {
        this.#take(path, there);
      } else if (sameText(there, read)) {
        // Nothing moved there: the page's text is an edit of what it was one of.
        this.#theirs.delete(path);
      } else if (there !== undefined && isPages) {
        // The disk holds what the page has or is writing: an edit of it.
        this.#rebase(path, there);
      } else {
        this.#theirs.set(path, there);
      }
    }
    this.#derive();
  }

  /**
   * Writes the file at `path` as the page has it; why it was not written, where it was not. A
   * file's saves go one after another, each of the text and the disk's as they stand at its
   * turn: one sent beside another would name a text of the disk the other is replacing.
   */
  save(path: string): Promise<string | undefined> {
    const turn = (this.#turns.get(path) ?? Promise.resolve()).then(() => this.#write(path));
    // The next waits for this one however it ends, and hears nothing of how.
    this.#turns.set(
      path,
      turn.then(
        () => undefined,
        () => undefined,
      ),
    );
    return turn;
  }

  async #write(path: string): Promise<string | undefined> {
    const text = this.#texts.held()[path];
    const of = this.#base.get(path);
    if (text === undefined || text === of?.text) {
      return undefined;
    }
    const written = this.#marked.has(path) ? byteOrderMark + text : text;
    this.#saving.set(path, text);
    const answer = await this.#send({ kind: 'save', file: path, text: written, of: of?.digest });
    this.#saving.delete(path);
    const saved = resultOf(answer);
    if (saved === undefined) {
      return refusalOf(answer) ?? 'The playground was restarted: nothing was written.';
    }
    // The page's text, of the disk's as written: the mark it may begin with stays noted.
    this.#theirs.delete(path);
    this.#base.set(path, { text, digest: saved.digest });
    this.#saves += 1;
    this.#savedAt.set(path, this.#saves);
    this.#derive();
    return undefined;
  }

  stop(): void {
    this.#stopListening();
    this.#unsaved.clear();
    this.#asked.clear();
  }
}
