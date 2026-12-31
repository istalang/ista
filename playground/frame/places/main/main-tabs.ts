/**
 * The panels open as tabs of the main area, beside the files' (../../code/open-files.ts): a panel
 * at one of its items each, so one panel opened at two items is two tabs.
 *
 * - **A tab keeps its item itself:** the view holds only what was last opened, and lets go of it
 *   at the next run; a tab stays until it is closed.
 * - **Which is in front is derived, never kept in step:** a panel's tab is in front from the
 *   moment it was shown until a file is looked at, which the files count (`looked`). Rejected: a
 *   flag the files clear, which every way of looking at a file would have to remember.
 */

/** A tab of a panel: the panel by its key, at the item it was opened at. */
export interface PanelTab {
  readonly key: string;
  readonly item: unknown;
}

export interface MainTabs {
  readonly tabs: readonly PanelTab[];
  /** The tab last shown, and how many looks at a file there had been by then. */
  readonly shown?: { readonly tab: string; readonly looked: number };
}

export const noTabs: MainTabs = { tabs: [] };

/** What names an item in a key: its JSON, which is what tells two items apart. */
export const itemName = (item: unknown): string => (item === undefined ? '' : JSON.stringify(item));

/** What tells a tab from every other. */
export const tabId = ({ key, item }: PanelTab): string => `${key}:${itemName(item)}`;

/** `held` with `tab` shown, opened if it was not, as of `looked` looks at a file. */
export function tabShown({ tabs }: MainTabs, tab: PanelTab, looked: number): MainTabs {
  const id = tabId(tab);
  return {
    tabs: tabs.some((each) => tabId(each) === id) ? tabs : [...tabs, tab],
    shown: { tab: id, looked },
  };
}

/** `held` without the tab `id`: the one beside it is shown in its place, if it was in front. */
export function tabClosed({ tabs, shown }: MainTabs, id: string): MainTabs {
  const at = tabs.findIndex((each) => tabId(each) === id);
  const left = tabs.filter((each) => tabId(each) !== id);
  const beside = left[at] ?? left[at - 1];
  if (shown?.tab !== id) {
    return shown === undefined ? { tabs: left } : { tabs: left, shown };
  }
  return beside === undefined
    ? { tabs: left }
    : { tabs: left, shown: { tab: tabId(beside), looked: shown.looked } };
}

/** The tab in front of the code after `looked` looks at a file; none where a file is. */
export function tabInFront({ tabs, shown }: MainTabs, looked: number): PanelTab | undefined {
  return shown?.looked === looked ? tabs.find((each) => tabId(each) === shown.tab) : undefined;
}
