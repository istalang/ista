/** A row of the explorer's tree, the kit's row of a side panel with a file's or a folder's marks: its fold, its icon, then its name. */

import type { ReactNode } from 'react';
import { Button } from 'react-aria-components';
import { Icon } from '../../../kit/blocks/icon.tsx';
import { SideRow } from '../../../kit/place/side-row.tsx';

const icons = {
  folded: 'M6 4l4 4-4 4',
  unfolded: 'M4 6l4 4 4-4',
  folder:
    'M1.5 4.5a1 1 0 0 1 1-1h3.2l1.5 1.6h6.3a1 1 0 0 1 1 1v6.4a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1z',
  file: 'M4 1.8h5L12.3 5v9.2H4zM9 1.8V5h3.3',
} as const;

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
    <SideRow
      icon={
        <Icon
          path={icons[isFolder ? 'folder' : 'file']}
          tone={isFolder ? 'text-amber' : 'text-ice'}
        />
      }
      isShown={isShown}
      lead={
        fold === undefined ? undefined : (
          <Button
            className="flex-none cursor-pointer border-0 bg-transparent p-0 outline-none"
            slot="chevron"
          >
            <Icon path={icons[fold]} tone="text-mute" />
          </Button>
        )
      }
      level={level}
    >
      {children}
    </SideRow>
  );
}
