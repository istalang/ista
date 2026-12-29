/**
 * The frame's two modes and what is open in each (docs/work/playground/contracts.md §6): a page
 * holding an editor shows it beside one panel; a page reading the project's files shows two
 * panels side by side, a list of every panel beside them.
 *
 * Which panels are open, which side a narrow page shows and the theme are the page's own state.
 */

import { usePageState } from '../kit/page-state.ts';
import { builtInIds } from '../panels/built-in-ids.ts';

/** `web` holds an editor; `local` reads the project's files. */
export type Mode = 'web' | 'local';

export type Theme = 'dark' | 'light';

/** The theme, the person's choice on the page, and how it is set. */
export const useTheme = (): readonly [Theme, (theme: Theme) => void] =>
  usePageState<Theme>('theme', 'dark');

/** Which side a narrow page shows. */
export type Side = 'code' | 'panels';

const slots: Readonly<Record<Mode, number>> = { web: 1, local: 2 };

const first: Readonly<Record<Mode, readonly string[]>> = {
  web: [builtInIds.debugger],
  local: [builtInIds.debugger, builtInIds.calls],
};

/** The open panels with `key` among them: where it is if already open, else first, the oldest closing. */
function withOpened(open: readonly string[], key: string, mode: Mode): readonly string[] {
  return open.includes(key) ? open : [key, ...open].slice(0, slots[mode]);
}

/** The panels open, first the one a narrow page shows, and how one is opened. */
export function useOpenPanels(mode: Mode): readonly [readonly string[], (key: string) => void] {
  const [open, setOpen] = usePageState<readonly string[]>('open-panels', first[mode]);
  return [open, (key) => setOpen(withOpened(open, key, mode))];
}
