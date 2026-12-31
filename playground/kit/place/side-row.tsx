/**
 * A row of a list in a side panel (the files, a plug-in's section beneath them): one height, one
 * hover and one mark of the row whose tab is in front, so a section reads as part of its panel.
 *
 * It draws the row's content, never what is pressed: the explorer's row is an item of a tree, a
 * plug-in's a button of its own.
 */

import type { ReactNode } from 'react';

/** How far a row stands in, and each level within another further, in pixels. */
const margin = 6;
const indent = 12;

export function SideRow({
  level = 1,
  isShown = false,
  lead,
  icon,
  children,
}: {
  /** How deep it stands: 1 at the list's edge. */
  readonly level?: number;
  /** Whether what it names is in front in the main area. */
  readonly isShown?: boolean;
  /** What stands before its icon (a fold's mark); its room is kept where there is none. */
  readonly lead?: ReactNode;
  readonly icon: ReactNode;
  /** Its name, then whatever stands at its end. */
  readonly children: ReactNode;
}): ReactNode {
  return (
    <span
      className={`group flex h-[24px] items-center gap-1 pr-1.5 text-[13px] small:h-11 ${isShown ? 'bg-hover text-ink' : 'hover:bg-raise'}`}
      style={{ paddingLeft: margin + (level - 1) * indent }}
    >
      {lead ?? <span className="w-4 flex-none" />}
      {icon}
      {children}
    </span>
  );
}
