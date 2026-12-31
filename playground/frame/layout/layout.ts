/**
 * The frame's two modes, and its theme, which is the page's own state.
 */

import { usePageState } from '../../kit/page-state.ts';

/** `web` edits the project; `local` reads its files. */
export type Mode = 'web' | 'local';

export type Theme = 'dark' | 'light';

/** The theme, the person's choice on the page, and how it is set. */
export const useTheme = (): readonly [Theme, (theme: Theme) => void] =>
  usePageState<Theme>('theme', 'dark');
