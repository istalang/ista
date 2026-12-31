/**
 * A section that folds (the canvas, Blocks: acc; the debugger's sections): its head a button
 * saying whether it is open, its body drawn only while it is.
 *
 * Whether it is open is its owner's to keep: what a person folded stays folded while the panel
 * is unmounted, which state inside this component could not do.
 */

import type { ReactNode } from 'react';
import { Button } from 'react-aria-components';

export function Fold({
  title,
  detail,
  count,
  isOpen,
  onToggle,
  strong = false,
  children,
}: {
  readonly title: string;
  /** Beside the title, as code: a function's parameters. */
  readonly detail?: string;
  /** What it holds, counted, at the head's end. */
  readonly count?: ReactNode;
  readonly isOpen: boolean;
  readonly onToggle: () => void;
  /** A section's head, on a fill of its own; else a row of a card. */
  readonly strong?: boolean;
  readonly children: ReactNode;
}): ReactNode {
  const head = strong
    ? 'min-h-8 bg-raise px-3 text-[13px] font-medium'
    : 'min-h-[42px] bg-transparent px-[13px] hover:bg-hover';
  return (
    <section className="border-line border-t first:border-t-0">
      <Button
        aria-expanded={isOpen}
        className={`flex w-full min-w-0 cursor-pointer items-center gap-2 border-0 text-left text-ink small:min-h-11 ${head}`}
        onPress={onToggle}
      >
        <span aria-hidden="true" className="w-3 text-mute">
          {isOpen ? '▾' : '▸'}
        </span>
        <span className={strong ? '' : 'font-medium font-mono text-[13px]'}>{title}</span>
        {detail === undefined ? null : (
          <span className="truncate font-mono text-[12.5px] text-mute">{detail}</span>
        )}
        {count === undefined ? null : <span className="ml-auto flex-none">{count}</span>}
      </Button>
      {isOpen ? children : null}
    </section>
  );
}
