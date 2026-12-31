/**
 * A panel's own buttons, drawn in the bar of the place it stands in: the bottom panel has one bar,
 * its tabs and then what the open tab does (docs/arch/playground-plugins.md, Where a panel stands). A panel says
 * them inside itself, as any of its parts, and the page puts them in its bar; where it stands in
 * no bar they are a row over the panel.
 *
 * Rejected: a second export of the panel's module for its bar. Its buttons would then be drawn
 * outside the panel's own state and boundary, and every panel with a filter would lift it.
 */

import { type ReactNode, useContext } from 'react';
import { createPortal } from 'react-dom';
import { BarGiven } from './place-given.ts';

export function InBar({ children }: { readonly children: ReactNode }): ReactNode {
  const bar = useContext(BarGiven);
  if (bar === undefined) {
    return (
      <div className="flex min-h-[42px] min-w-0 flex-none flex-wrap items-center gap-x-1 gap-y-1 border-line border-b px-2.5 py-1">
        {children}
      </div>
    );
  }
  return bar === null ? null : createPortal(children, bar);
}
