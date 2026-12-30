/** A row of the explorer's tree, as it is drawn at its depth: its fold, its icon, then its name. */

import type { ReactNode } from 'react';
import { Button } from 'react-aria-components';

const icons = {
  folded: 'M6 4l4 4-4 4',
  unfolded: 'M4 6l4 4 4-4',
  folder:
    'M1.5 4.5a1 1 0 0 1 1-1h3.2l1.5 1.6h6.3a1 1 0 0 1 1 1v6.4a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1z',
  file: 'M4 1.8h5L12.3 5v9.2H4zM9 1.8V5h3.3',
} as const;

function Icon({ of, tone }: { readonly of: keyof typeof icons; readonly tone: string }): ReactNode {
  return (
    <svg
      aria-hidden="true"
      className={`flex-none ${tone}`}
      fill="none"
      height="16"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.2"
      viewBox="0 0 16 16"
      width="16"
    >
      <path d={icons[of]} />
    </svg>
  );
}

/** How far a row stands in, and each folder's further, in pixels. */
const margin = 6;
const indent = 12;

/** A row's content at its depth: its fold, its icon, then `children`. */
export function Row({
  level,
  fold,
  isFolder,
  isShown = false,
  children,
}: {
  readonly level: number;
  readonly fold?: 'folded' | 'unfolded' | undefined;
  readonly isFolder: boolean;
  readonly isShown?: boolean;
  readonly children: ReactNode;
}): ReactNode {
  return (
    <span
      className={`group flex h-[24px] items-center gap-1 pr-1.5 small:h-11 ${isShown ? 'bg-hover text-ink' : 'hover:bg-raise'}`}
      style={{ paddingLeft: margin + (level - 1) * indent }}
    >
      {fold === undefined ? (
        <span className="w-4 flex-none" />
      ) : (
        <Button
          className="flex-none cursor-pointer border-0 bg-transparent p-0 outline-none"
          slot="chevron"
        >
          <Icon of={fold} tone="text-mute" />
        </Button>
      )}
      <Icon of={isFolder ? 'folder' : 'file'} tone={isFolder ? 'text-amber' : 'text-ice'} />
      {children}
    </span>
  );
}
