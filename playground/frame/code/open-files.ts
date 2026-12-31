/**
 * The tabs of the main area (docs/work/playground/plan.md § P5h, design-next.md § Where a panel
 * stands): the files open over the code and the panels opened there, one list in the order they
 * were opened, one of them in front. Of the page alone, and of either shell: what shows a file
 * (the page's editor, the reader of a project's files) follows it.
 *
 * - **A union by kind:** a file, or a panel by its key at the item it was opened at, so one panel
 *   opened at two items is two tabs. One rule opens a tab once and one closes it, whatever it is.
 * - **The file the editor shows is held beside the tab in front:** under a panel the editor stays
 *   on its file, and the code following the run goes from file to file there (`lead`) without
 *   taking the panel a person put in front; a person's look at a file (`look`) brings it in front.
 * - **A file only looked at is a preview,** one tab at most, which the next file looked at takes:
 *   a file pressed once, or gone to with a line of it, so a walk through a library leaves no
 *   trail of tabs. It is kept once it is edited or pressed twice, as VS Code's preview is.
 * - **A tab closed gives its place to the one beside it,** the next or else the one before,
 *   whatever that is; the last closed leaves none.
 * - A file is named by its path as the build names it (`orders/buy.ista`, `../library/a.ista`),
 *   or, one no build lists (a std module), by its document's address.
 */

import { itemName, type OpenedPanel, stored } from '@istalang/ista/playground';

/** A file's tab, and whether the file is only looked at. */
export interface OpenFile {
  readonly kind: 'file';
  readonly file: string;
  readonly isPreview: boolean;
}

/** A panel's tab: the panel by its key, at the item it was opened at. */
export interface OpenPanel {
  readonly kind: 'panel';
  readonly key: string;
  readonly item: unknown;
}

export type OpenTab = OpenFile | OpenPanel;

/** What tells a tab from every other. */
export const tabId = (tab: OpenTab): string =>
  tab.kind === 'file' ? `file:${tab.file}` : `panel:${tab.key}:${itemName(tab.item)}`;

const fileTab = (file: string, isPreview: boolean): OpenFile => ({ kind: 'file', file, isPreview });
const isFile = (tab: OpenTab): tab is OpenFile => tab.kind === 'file';

/** The files among `tabs`, in their order. */
export const filesOf = (tabs: readonly OpenTab[]): readonly OpenFile[] => tabs.filter(isFile);

/** The tab of `file` among `tabs`; none where it is not open. */
export const fileTabIn = (
  tabs: readonly OpenTab[],
  file: string | undefined,
): OpenFile | undefined => filesOf(tabs).find((tab) => tab.file === file);

/** The tabs in their order, the one in front, and the file the editor shows. */
interface TabsOpen {
  readonly tabs: readonly OpenTab[];
  /** The tab in front, by its id; none with no tab. */
  readonly front: string | undefined;
  /** The file the editor shows, in front or under a panel; none with no file open. */
  readonly shown: string | undefined;
}

/** The tab in front of `open`; none with no tab. */
export const tabInFront = ({ tabs, front }: TabsOpen): OpenTab | undefined =>
  tabs.find((tab) => tabId(tab) === front);

/** The panel whose tab is in front of `open`, by its key and item; none where a file is, or no tab. */
export function panelInFront(open: TabsOpen): OpenedPanel | undefined {
  const front = tabInFront(open);
  return front?.kind === 'panel' ? { panel: front.key, item: front.item } : undefined;
}

/** `tabs` with `file` open: where it is, else as the one preview. */
function withFile(tabs: readonly OpenTab[], file: string): readonly OpenTab[] {
  if (tabs.some((tab) => isFile(tab) && tab.file === file)) {
    return tabs;
  }
  const preview = fileTab(file, true);
  const at = tabs.findIndex((tab) => isFile(tab) && tab.isPreview);
  return at < 0 ? [...tabs, preview] : tabs.with(at, preview);
}

/** `open` with the editor on `file`, in front where a person looked or no panel is. */
function shownIn(open: TabsOpen, file: string, byPerson: boolean): TabsOpen {
  const isUnderPanel = !byPerson && tabInFront(open)?.kind === 'panel';
  return {
    tabs: withFile(open.tabs, file),
    front: isUnderPanel ? open.front : tabId(fileTab(file, false)),
    shown: file,
  };
}

/** The tab nearest to where `tab` is in `tabs` that `stays`: the next, else the one before. */
function beside<Tab extends OpenTab>(
  tabs: readonly OpenTab[],
  tab: OpenTab | undefined,
  stays: (each: OpenTab) => each is Tab,
): Tab | undefined {
  const at = tab === undefined ? -1 : tabs.indexOf(tab);
  return at < 0 ? undefined : (tabs.slice(at).find(stays) ?? tabs.slice(0, at).findLast(stays));
}

/** `open` without the tabs `isGone` says closed: what was in front, and the file shown, each give way to the nearest left. */
function closedIn(open: TabsOpen, isGone: (tab: OpenTab) => boolean): TabsOpen {
  const { tabs, shown } = open;
  const stays = (tab: OpenTab): tab is OpenTab => !isGone(tab);
  const staysFile = (tab: OpenTab): tab is OpenFile => isFile(tab) && !isGone(tab);
  const front = beside(tabs, tabInFront(open), stays);
  const file = beside(tabs, fileTabIn(tabs, shown), staysFile);
  return {
    tabs: tabs.filter(stays),
    front: front && tabId(front),
    // A file that comes in front is the one shown.
    shown: front?.kind === 'file' ? front.file : file?.file,
  };
}

/** The tabs of the main area, held for a page. */
export interface OpenFiles {
  readonly get: () => TabsOpen;
  readonly subscribe: (changed: () => void) => () => void;
  /** Shows `file` in front, a preview unless it is open and kept already: a person's look, or a link's. */
  readonly look: (file: string) => void;
  /**
   * Has the editor show `file` as `look` does, for the code following the run: a panel a person
   * put in front stays there while the program goes from file to file under it.
   */
  readonly lead: (file: string) => void;
  /** Keeps the tab of `file`, where it is open. */
  readonly keep: (file: string) => void;
  readonly close: (file: string) => void;
  /** Shows the panel `key` at `item` in front, its tab opened where it is not. */
  readonly showPanel: (key: string, item: unknown) => void;
  /** Closes the tab `id` (`tabId`), whatever it is. */
  readonly closeTab: (id: string) => void;
  /** Closes the tabs of the files `isGone` says are no more. */
  readonly gone: (isGone: (file: string) => boolean) => void;
  /** The files go by other names now: each tab stays where it is, under what `renamed` gives. */
  readonly rename: (renamed: (file: string) => string) => void;
  /** Leaves `file` alone open, kept: another program is on the page. */
  readonly only: (file: string) => void;
}

const none: TabsOpen = { tabs: [], front: undefined, shown: undefined };

const alone = (file: string): TabsOpen => {
  const tab = fileTab(file, false);
  return { tabs: [tab], front: tabId(tab), shown: file };
};

/** `open` with the panel `tab` in front, opened where it was not. */
function panelShownIn({ tabs, shown }: TabsOpen, tab: OpenPanel): TabsOpen {
  const id = tabId(tab);
  return {
    tabs: tabs.some((each) => tabId(each) === id) ? tabs : [...tabs, tab],
    front: id,
    shown,
  };
}

/** `open` with each file under the name `renamed` gives it. */
function renamedIn(open: TabsOpen, renamed: (file: string) => string): TabsOpen {
  const moved = (tab: OpenTab): OpenTab =>
    isFile(tab) ? { ...tab, file: renamed(tab.file) } : tab;
  const front = tabInFront(open);
  return {
    tabs: open.tabs.map(moved),
    front: front && tabId(moved(front)),
    shown: open.shown === undefined ? undefined : renamed(open.shown),
  };
}

/** The tabs of a page's main area, the file `first` alone and kept where one is given. */
export function openFiles(first?: string): OpenFiles {
  const { get, set, subscribe } = stored<TabsOpen>(first === undefined ? none : alone(first));
  const closeFiles = (isGone: (file: string) => boolean) =>
    set(closedIn(get(), (tab) => isFile(tab) && isGone(tab.file)));
  return {
    get,
    subscribe,
    look: (file) => set(shownIn(get(), file, true)),
    lead: (file) => set(shownIn(get(), file, false)),
    keep: (file) => {
      const { tabs, ...open } = get();
      if (tabs.some((tab) => isFile(tab) && tab.file === file && tab.isPreview)) {
        const kept = (tab: OpenTab) =>
          isFile(tab) && tab.file === file ? fileTab(file, false) : tab;
        set({ ...open, tabs: tabs.map(kept) });
      }
    },
    close: (file) => closeFiles((each) => each === file),
    showPanel: (key, item) => set(panelShownIn(get(), { kind: 'panel', key, item })),
    closeTab: (id) => set(closedIn(get(), (tab) => tabId(tab) === id)),
    gone: closeFiles,
    rename: (renamed) => set(renamedIn(get(), renamed)),
    only: (file) => set(alone(file)),
  };
}
