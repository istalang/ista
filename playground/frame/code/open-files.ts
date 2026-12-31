/**
 * The files open over the code, as tabs (docs/work/playground/plan.md § P5h): which there are,
 * in what order, and which one is shown. Of the page alone, and of either shell: what shows a
 * file (the page's editor, the reader of a project's files) follows it.
 *
 * - **A file only looked at is a preview,** one tab at most, which the next file looked at takes:
 *   a file pressed once, or gone to with a line of it, so a walk through a library leaves no
 *   trail of tabs. It is kept once it is edited or pressed twice, as VS Code's preview is.
 * - **A tab closed shows the one beside it,** the next or else the one before; the last closed
 *   shows none.
 * - A file is named by its path as the build names it (`orders/buy.ista`, `../library/a.ista`),
 *   or, one no build lists (a std module), by its document's address.
 */

import { stored } from '@istalang/ista/playground';

/** A tab: its file, and whether it is only looked at. */
export interface OpenFile {
  readonly file: string;
  readonly isPreview: boolean;
}

/** The tabs in their order, and the file shown; none with no tab. */
interface FilesOpen {
  readonly tabs: readonly OpenFile[];
  readonly shown: string | undefined;
  /**
   * How many times a person looked at a file (`look`, never `lead`). What is put in front of the
   * code (a panel's tab) keeps the count it saw, and is behind again once it grew: nothing is
   * told to step back.
   */
  readonly looked: number;
}

/** The tabs with `file` shown, where it is open, else as the one preview, after `looked` looks. */
function shownIn({ tabs }: FilesOpen, file: string, looked: number): FilesOpen {
  if (tabs.some((tab) => tab.file === file)) {
    return { tabs, shown: file, looked };
  }
  const preview: OpenFile = { file, isPreview: true };
  const at = tabs.findIndex(({ isPreview }) => isPreview);
  return { tabs: at < 0 ? [...tabs, preview] : tabs.with(at, preview), shown: file, looked };
}

/** The tabs with that of `file`, where it is open, kept. */
function keptIn({ tabs, ...open }: FilesOpen, file: string): FilesOpen {
  return {
    ...open,
    tabs: tabs.map((tab) => (tab.file === file ? { file, isPreview: false } : tab)),
  };
}

/** The tabs with those `isGone` says closed: what was shown gives way to the nearest left. */
function closedIn(
  { tabs, shown, looked }: FilesOpen,
  isGone: (file: string) => boolean,
): FilesOpen {
  const left = tabs.filter(({ file }) => !isGone(file));
  if (shown === undefined || !isGone(shown)) {
    return { tabs: left, shown, looked };
  }
  const at = tabs.findIndex(({ file }) => file === shown);
  const beside =
    tabs.slice(at).find(({ file }) => !isGone(file)) ??
    tabs.slice(0, at).findLast(({ file }) => !isGone(file));
  return { tabs: left, shown: beside?.file, looked };
}

/** The files open, held for a page. */
export interface OpenFiles {
  readonly get: () => FilesOpen;
  readonly subscribe: (changed: () => void) => () => void;
  /** Shows `file`, a preview unless it is open and kept already: a person's look, or a link's. */
  readonly look: (file: string) => void;
  /**
   * Shows `file` as `look` does, for the code following the run: no look of a person's, so what
   * one put in front of the code stays there while the program goes from file to file under it.
   */
  readonly lead: (file: string) => void;
  /** Keeps the tab of `file`, where it is open. */
  readonly keep: (file: string) => void;
  readonly close: (file: string) => void;
  /** Closes the tabs of the files `isGone` says are no more. */
  readonly gone: (isGone: (file: string) => boolean) => void;
  /** The files go by other names now: each tab stays where it is, under what `renamed` gives. */
  readonly rename: (renamed: (file: string) => string) => void;
  /** Leaves `file` alone open, kept: another program is on the page. */
  readonly only: (file: string) => void;
}

const alone = (file: string, looked: number): FilesOpen => ({
  tabs: [{ file, isPreview: false }],
  shown: file,
  looked,
});

/** The files open on a page, `first` alone and kept where one is given. */
export function openFiles(first?: string): OpenFiles {
  const { get, set, subscribe } = stored<FilesOpen>(
    first === undefined ? { tabs: [], shown: undefined, looked: 0 } : alone(first, 0),
  );
  return {
    get,
    subscribe,
    look: (file) => set(shownIn(get(), file, get().looked + 1)),
    lead: (file) => set(shownIn(get(), file, get().looked)),
    keep: (file) => {
      if (get().tabs.some((tab) => tab.file === file && tab.isPreview)) {
        set(keptIn(get(), file));
      }
    },
    close: (file) => set(closedIn(get(), (each) => each === file)),
    gone: (isGone) => set(closedIn(get(), isGone)),
    rename: (renamed) => {
      const { tabs, shown, looked } = get();
      set({
        looked,
        tabs: tabs.map(({ file, isPreview }) => ({ file: renamed(file), isPreview })),
        shown: shown === undefined ? undefined : renamed(shown),
      });
    },
    only: (file) => set(alone(file, get().looked + 1)),
  };
}
