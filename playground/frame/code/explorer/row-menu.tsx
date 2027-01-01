/** What is done to a row of the explorer's tree where the project is edited, in a menu of its own. */

import type { ReactNode } from 'react';
import { IconButton } from '../../../kit/blocks/buttons/icon-button.tsx';
import { CardMenu, CardMenuItem } from '../../../view/page/card-menu.tsx';
import type { TreeEditing } from './editing.ts';
import { placeOf, type TreeNode } from './file-tree.ts';

const MORE = '⋯';
const FILE = 'New file…';
const FOLDER = 'New folder…';
const RENAME = 'Rename…';
const DELETE = 'Delete…';
const option = 'block rounded-md px-2.5 py-1.5 text-[13px] text-ink';

/** What is done to `node`: a folder may be given more; one that may not be changed has nothing done to it. */
export function RowMenu({
  node,
  editing,
}: {
  readonly node: TreeNode;
  readonly editing: TreeEditing;
}): ReactNode {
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
    <CardMenu
      offset={4}
      onAction={(asked) => does.find(([title]) => title === asked)?.[1]()}
      placement="bottom end"
      sized="min-w-[150px] rounded-lg p-1"
      trigger={
        <IconButton said={`What to do with ${node.name}`} shows="withRow" stands="row">
          <span aria-hidden="true">{MORE}</span>
        </IconButton>
      }
    >
      {does.map(([title]) => (
        <CardMenuItem id={title} key={title} shaped={option}>
          {title}
        </CardMenuItem>
      ))}
    </CardMenu>
  );
}
