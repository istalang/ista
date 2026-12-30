/**
 * The frame's two modes and what is open in each (docs/arch/playground-plugins.md), beside the
 * code: one panel where the page edits it, two and a list of every panel where it only reads the
 * project's files, as wide as the panels are made.
 *
 * Which panels are open, which side a narrow page shows and the theme are the page's own state.
 */

import { usePageState } from '../../kit/page-state.ts';
import { builtInIds } from '../../panels/built-in-ids.ts';

/** `web` edits the project; `local` reads its files. */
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
