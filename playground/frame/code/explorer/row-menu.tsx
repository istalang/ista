/** What is done to a row of the explorer's tree where the project is edited, in a menu of its own. */

import type { ReactNode } from 'react';
import { Button, Menu, MenuItem, MenuTrigger } from 'react-aria-components';
import { CardPopover } from '../../../view/page/card-popover.tsx';
import { useFramePortal } from '../../../view/page/frame-portal.ts';
import type { TreeEditing } from './editing.ts';
import { placeOf, type TreeNode } from './file-tree.ts';

const MORE = '⋯';
const FILE = 'New file…';
const FOLDER = 'New folder…';
const RENAME = 'Rename…';
const DELETE = 'Delete…';
const option =
  'block cursor-pointer rounded-md px-2.5 py-1.5 text-[13px] text-ink outline-none data-[focused]:bg-hover';

/** What is done to `node`: a folder may be given more; one that may not be changed has nothing done to it. */
export function RowMenu({
  node,
  editing,
}: {
  readonly node: TreeNode;
  readonly editing: TreeEditing;
}): ReactNode {
  const { placed, portal } = useFramePortal();
  const at = placeOf(node);
  const does: readonly (readonly [string, () => void])[] = [
    ...(node.kind === 'folder'
      ? ([
          [FILE, () => editing.ask({ what: 'file', at })],
          [FOLDER, () => editing.ask({ what: 'folder', at })],
        ] as const)
      : []),
    [RENAME, () => editing.ask({ what: 'rename', at })],
    [DELETE, () => editing.remove(at)],
  ];
  if (!editing.mayChange(at)) {
    return null;
  }
  return (
    <span className="flex-none" ref={placed}>
      <MenuTrigger>
        <Button
          aria-label={`What to do with ${node.name}`}
          className="grid size-5 cursor-pointer place-items-center rounded border-0 bg-transparent text-mute opacity-0 hover:bg-line hover:text-ink focus-visible:opacity-100 group-hover:opacity-100 aria-expanded:opacity-100 small:size-9 small:opacity-100"
        >
          <span aria-hidden="true">{MORE}</span>
        </Button>
        <CardPopover
          offset={4}
          placement="bottom end"
          portal={portal}
          sized="min-w-[150px] rounded-lg p-1"
        >
          <Menu
            className="outline-none"
            onAction={(key) => does.find(([title]) => title === key)?.[1]()}
          >
            {does.map(([title]) => (
              <MenuItem className={option} id={title} key={title}>
                {title}
              </MenuItem>
            ))}
          </Menu>
        </CardPopover>
      </MenuTrigger>
    </span>
  );
}
