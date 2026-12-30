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

/** The most panels open side by side, and the width they need for it, in pixels. */
const most: Readonly<Record<Mode, number>> = { web: 1, local: 2 };
const wideEnough = 760;

const first: Readonly<Record<Mode, readonly string[]>> = {
  web: [builtInIds.debugger],
  local: [builtInIds.debugger, builtInIds.calls],
};

/** The panels of a page as they stand: those drawn, and how one is opened. */
export interface PanelsOpen {
  /** Those drawn, side by side. */
  readonly drawn: readonly string[];
  /** Whether several stand side by side, a list of every panel beside them; else one, under tabs. */
  readonly isWide: boolean;
  readonly open: (key: string) => void;
}

/**
 * The panels open where they are `width` wide, none where it is not measured. One opened stays
 * where it is if it is drawn, else it is first and the oldest closes: narrow, the first alone is
 * drawn, and the second is there again as they are made wide.
 */
export function useOpenPanels(mode: Mode, width: number | undefined): PanelsOpen {
  const [kept, setKept] = usePageState<readonly string[]>('open-panels', first[mode]);
  const isWide = mode === 'local' && (width === undefined || width > wideEnough);
  const drawn = kept.slice(0, isWide ? most[mode] : 1);
  return {
    drawn,
    isWide,
    open: (key) => {
      if (!drawn.includes(key)) {
        setKept([key, ...kept.filter((each) => each !== key)].slice(0, most[mode]));
      }
    },
  };
}
