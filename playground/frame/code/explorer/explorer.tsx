/**
 * The files of the page's project, beside its code (docs/work/playground/plan.md § P5h): the
 * project's own as a tree, and under it each library it links, folded at first, read only. Where
 * the page edits the project it makes, renames and deletes files here; where it only reads them,
 * the list is what the build names.
 */

import type { ReactNode } from 'react';
import { Button } from 'react-aria-components';
import { usePageState } from '../../../kit/page-state.ts';
import type { BaseSession } from '../../../view/base-session.ts';
import { errorsByFile } from '../../../view/build.ts';
import type { OpenFiles } from '../open-files.ts';
import { type ExplorerEdits, type TreeEditing, useEditing } from './editing.ts';
import { ExplorerTree, type FileRows } from './explorer-tree.tsx';
import { fileTree, librariesOf, ownFiles } from './file-tree.ts';

const FILES = 'Files';
const NONE = 'The project’s files are listed once a build is made.';
const none: ReadonlySet<string> = new Set();

const headIcons = {
  file: 'M9 2H4v12h4M9 2l3 3v3M9 2v3h3M12 10v4M10 12h4',
  folder: 'M8 13H2V4h4l1.5 1.5H14V8M12 10v4M10 12h4',
  fold: 'M5.5 5.5h8v8h-8zM2.5 10.500v-8h8M7.500 9.500h4',
} as const;

function HeadButton({
  title,
  icon,
  onPress,
}: {
  readonly title: string;
  readonly icon: keyof typeof headIcons;
  readonly onPress: () => void;
}): ReactNode {
  return (
    <Button
      aria-label={title}
      className="grid size-6 cursor-pointer place-items-center rounded border-0 bg-transparent text-mute hover:bg-hover hover:text-ink small:size-11"
      onPress={onPress}
    >
      <svg
        aria-hidden="true"
        fill="none"
        height="16"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.2"
        viewBox="0 0 16 16"
        width="16"
      >
        <path d={headIcons[icon]} />
      </svg>
    </Button>
  );
}

/** The explorer's head: what it is, and what is made in the project and folded there. */
function Head({
  editing,
  onFoldAll,
}: {
  readonly editing: TreeEditing | undefined;
  readonly onFoldAll: () => void;
}): ReactNode {
  return (
    <div className="flex min-h-9 flex-none items-center gap-0.5 border-line border-b pr-1.5 pl-3.5">
      <h2 className="m-0 flex-1 font-medium text-[12px] text-mute uppercase tracking-[0.04em]">
        {FILES}
      </h2>
      {editing === undefined ? null : (
        <>
          <HeadButton
            icon="file"
            onPress={() => editing.ask({ what: 'file', at: '' })}
            title="New file"
          />
          <HeadButton
            icon="folder"
            onPress={() => editing.ask({ what: 'folder', at: '' })}
            title="New folder"
          />
        </>
      )}
      <HeadButton icon="fold" onPress={onFoldAll} title="Fold all folders" />
    </div>
  );
}

/** `set` with `each` in it where it was not, and without it where it was. */
function toggled(set: ReadonlySet<string>, each: string): ReadonlySet<string> {
  const next = new Set(set);
  if (!next.delete(each)) {
    next.add(each);
  }
  return next;
}

/** A library's files, in a section that is folded at first. */
function Library({
  words,
  children,
}: {
  readonly words: string;
  readonly children: ReactNode;
}): ReactNode {
  const [isOpen, setIsOpen] = usePageState<boolean>(`files:library:${words}`, false);
  return (
    <section className="border-line border-t">
      <Button
        aria-expanded={isOpen}
        className="flex min-h-7 w-full cursor-pointer items-center gap-1.5 border-0 bg-transparent px-2 text-left text-[12.5px] text-text hover:bg-raise small:min-h-11"
        onPress={() => setIsOpen(!isOpen)}
      >
        <span aria-hidden="true" className="w-3 text-mute">
          {isOpen ? '▾' : '▸'}
        </span>
        {words}
      </Button>
      {isOpen ? children : null}
    </section>
  );
}

/** The project's files and its libraries', as the explorer lists them. */
export function Explorer({
  session: {
    now: { build },
  },
  open,
  shown,
  edits,
  onOpened,
}: {
  readonly session: BaseSession;
  readonly open: OpenFiles;
  readonly shown: string | undefined;
  readonly edits: ExplorerEdits | undefined;
  /** A file was opened: a drawer gives way to it. */
  readonly onOpened: () => void;
}): ReactNode {
  const [unfolded, setUnfolded] = usePageState<ReadonlySet<string>>('files:unfolded', none);
  const editing = useEditing(edits, (folder) => setUnfolded((held) => new Set([...held, folder])));
  const { files, folders } = edits?.listed ?? { files: ownFiles(build?.taken), folders: [] };
  /** The rows of a tree whose folders' folds are told apart by `scope`. */
  const rowsOf = (label: string, scope: string): Omit<FileRows, 'editing'> => ({
    label,
    shown,
    errors: errorsByFile(build),
    unfolded: new Set(
      [...unfolded].flatMap((path) => (path.startsWith(scope) ? [path.slice(scope.length)] : [])),
    ),
    onFold: (folder) => setUnfolded((held) => toggled(held, `${scope}${folder}`)),
    onLook: (file) => {
      open.look(file);
      onOpened();
    },
    onKeep: open.keep,
  });
  return (
    <>
      <Head editing={editing} onFoldAll={() => setUnfolded(none)} />
      <div className="min-h-0 flex-1 overflow-auto pb-3">
        {files.length === 0 ? (
          <p className="m-0 px-3.5 py-2.5 text-[13px] text-mute">{NONE}</p>
        ) : (
          <ExplorerTree
            editing={editing}
            nodes={fileTree(files, folders)}
            {...rowsOf('Files of the project', '')}
          />
        )}
        {librariesOf(build?.taken).map(({ words, files: its }) => (
          <Library key={words} words={words}>
            <ExplorerTree nodes={its} {...rowsOf(words, `${words}:`)} />
          </Library>
        ))}
      </div>
    </>
  );
}
