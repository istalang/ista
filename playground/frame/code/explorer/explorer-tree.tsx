/**
 * One tree of files (file-tree.ts), as VS Code's explorer draws one: a folder folds at a press, a
 * file is looked at by one press and kept open by two, and the arrow keys walk it, by the page's
 * one widget library's tree.
 *
 * Where the project is edited, a row has a menu of what is done to it, and F2 and Delete do two
 * of them; the field a name is typed in stands in the row it is for (name-field.tsx).
 */

import { counted } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Tree, TreeItem, TreeItemContent } from 'react-aria-components';
import { UnsavedDot } from '../unsaved-dot.tsx';
import type { Naming, TreeEditing } from './editing.ts';
import { placeOf, type TreeFolder, type TreeNode } from './file-tree.ts';
import { NameField } from './name-field.tsx';
import { RowMenu } from './row-menu.tsx';
import { Row } from './tree-row.tsx';

export interface FileRows {
  /** What the tree is of, as it is named to a reader of the page. */
  readonly label: string;
  /** The file shown, and how many errors the code of each has. */
  readonly shown: string | undefined;
  readonly errors: ReadonlyMap<string, number>;
  /** The files edited and not saved. */
  readonly unsaved: ReadonlySet<string>;
  /** The folders unfolded, by path. */
  readonly unfolded: ReadonlySet<string>;
  readonly onFold: (folder: string, isUnfolded: boolean) => void;
  readonly onLook: (file: string) => void;
  readonly onKeep: (file: string) => void;
  /** None where the files are only read. */
  readonly editing?: TreeEditing | undefined;
}

const newRow = 'new';
const folderKey = (path: string) => `folder:${path}`;
const fileKey = (file: string) => `file:${file}`;
const keyParts = /^(?<kind>folder|file):(?<path>.*)$/su;

/** What the row of `key` is of. */
function rowOf(key: string): { readonly isFolder: boolean; readonly path: string } | undefined {
  const { kind, path } = keyParts.exec(key)?.groups ?? {};
  return path === undefined ? undefined : { isFolder: kind === 'folder', path };
}

/** What the row `element` stands in is of. */
const rowAt = (element: Element) =>
  rowOf(element.closest<HTMLElement>('[role=row]')?.dataset.key ?? '');

const nodeKey = (node: TreeNode): string =>
  node.kind === 'folder' ? folderKey(node.path) : fileKey(node.file);

/** Whether an error is in `node`, a folder's in any file beneath it. */
const holdsError = (node: TreeNode, errors: ReadonlyMap<string, number>): boolean =>
  node.kind === 'file'
    ? errors.has(node.file)
    : node.within.some((each) => holdsError(each, errors));

const rowShape =
  'cursor-pointer outline-none data-[focus-visible]:shadow-[inset_0_0_0_1px_var(--color-ice)]';

const titles: Readonly<Record<Naming['what'], string>> = {
  file: 'Name of the new file',
  folder: 'Name of the new folder',
  rename: 'New name',
};

/** The field `naming` is typed in. */
function Field({
  naming,
  initial,
  editing,
}: {
  readonly naming: Naming;
  readonly initial?: string;
  readonly editing: TreeEditing;
}): ReactNode {
  return (
    <NameField
      label={titles[naming.what]}
      onLeave={() => editing.ask(undefined)}
      onName={(typed) => editing.named(naming, typed)}
      whyNot={(typed) => editing.whyNot(naming, typed)}
      {...(initial === undefined ? {} : { initial })}
    />
  );
}

/** The row something new is named in, where it is asked for in the folder at `folder`. */
function newIn(folder: string, editing: TreeEditing | undefined): ReactNode {
  const { naming } = editing ?? {};
  if (editing === undefined || naming === undefined || naming.what === 'rename') {
    return null;
  }
  return naming.at === folder ? (
    <TreeItem className={rowShape} id={newRow} key={newRow} textValue={titles[naming.what]}>
      <TreeItemContent>
        {({ level }) => (
          <Row isFolder={naming.what === 'folder'} level={level}>
            <Field editing={editing} naming={naming} />
          </Row>
        )}
      </TreeItemContent>
    </TreeItem>
  ) : null;
}

/** What stands in the row of `node`: its name, or the field it is renamed in, its errors, its menu. */
function Named({
  node,
  rows: { errors, unsaved, editing },
}: {
  readonly node: TreeNode;
  readonly rows: FileRows;
}): ReactNode {
  const naming = editing?.naming;
  if (editing !== undefined && naming?.what === 'rename' && naming.at === placeOf(node)) {
    return <Field editing={editing} initial={node.name} naming={naming} />;
  }
  const count = errors.get(placeOf(node));
  return (
    <>
      <span className={`min-w-0 flex-1 truncate ${holdsError(node, errors) ? 'text-err' : ''}`}>
        {node.name}
      </span>
      {count === undefined ? null : (
        <span className="flex-none font-mono text-[11.5px] text-err">{count}</span>
      )}
      {node.kind === 'file' && unsaved.has(node.file) ? <UnsavedDot className="mx-1" /> : null}
      {editing === undefined ? null : <RowMenu editing={editing} node={node} />}
    </>
  );
}

/** The row of `node`, with those within it. */
function nodeRow(node: TreeNode, given: FileRows): ReactNode {
  const { shown, errors, unfolded } = given;
  const count = errors.get(placeOf(node));
  const isFolder = node.kind === 'folder';
  const fold = unfolded.has(placeOf(node)) ? 'unfolded' : 'folded';
  return (
    <TreeItem
      aria-label={count === undefined ? node.name : `${node.name}, ${counted(count, 'error')}`}
      className={rowShape}
      hasChildItems={isFolder}
      id={nodeKey(node)}
      key={nodeKey(node)}
      textValue={node.name}
    >
      <TreeItemContent>
        {({ level }) => (
          <Row
            fold={isFolder ? fold : undefined}
            isFolder={isFolder}
            isShown={placeOf(node) === shown}
            level={level}
          >
            <Named node={node} rows={given} />
          </Row>
        )}
      </TreeItemContent>
      {isFolder ? rows(node.within, node.path, given) : null}
    </TreeItem>
  );
}

/** The rows of `nodes`, in the folder at `folder`. */
const rows = (nodes: readonly TreeNode[], folder: string, given: FileRows): ReactNode => (
  <>
    {newIn(folder, given.editing)}
    {nodes.map((node) => nodeRow(node, given))}
  </>
);

/** Every folder of `nodes`, those within them too. */
const foldersIn = (nodes: readonly TreeNode[]): readonly TreeFolder[] =>
  nodes.flatMap((node) => (node.kind === 'folder' ? [node, ...foldersIn(node.within)] : []));

export function ExplorerTree({
  nodes,
  ...given
}: FileRows & { readonly nodes: readonly TreeNode[] }): ReactNode {
  const { label, unfolded, onFold, onLook, onKeep, editing } = given;
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the keys, and the second press, of a row of the tree.
    <div
      onDoubleClick={({ target }) => {
        const row = rowAt(target as Element);
        // A second press in its menu's button or in the field of its name is that one's.
        const isOfRow = (target as Element).closest('button, input') === null;
        if (isOfRow && row !== undefined && !row.isFolder) {
          onKeep(row.path);
        }
      }}
      onKeyDown={(event) => {
        const row = rowAt(event.target as Element);
        if (editing === undefined || row === undefined || !editing.mayChange(row.path)) {
          return;
        }
        if (event.key === 'F2') {
          event.preventDefault();
          editing.ask({ what: 'rename', at: row.path });
        } else if (event.key === 'Delete' || (event.key === 'Backspace' && event.metaKey)) {
          event.preventDefault();
          editing.remove(row.path);
        }
      }}
    >
      <Tree
        aria-label={label}
        className="py-0.5 outline-none"
        expandedKeys={foldersIn(nodes)
          .filter(({ path }) => unfolded.has(path))
          .map(({ path }) => folderKey(path))}
        onAction={(key) => {
          const row = rowOf(String(key));
          if (row?.isFolder === true) {
            onFold(row.path, !unfolded.has(row.path));
          } else if (row !== undefined) {
            onLook(row.path);
          }
        }}
        onExpandedChange={(keys) => {
          const now = new Set([...keys].map(String));
          for (const { path } of foldersIn(nodes)) {
            const isUnfolded = now.has(folderKey(path));
            if (isUnfolded !== unfolded.has(path)) {
              onFold(path, isUnfolded);
            }
          }
        }}
        selectionMode="none"
      >
        {rows(nodes, '', given)}
      </Tree>
    </div>
  );
}
