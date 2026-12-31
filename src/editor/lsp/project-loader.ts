/**
 * The program an editor sees: the whole project, as `ista check` loads it, with the editor's open
 * documents over their files. An open document counts as a root too, so a file not saved yet, or
 * one outside the project, is still checked.
 *
 * - An unsaved buffer (VS Code's `untitled:` documents) is a root of its own, a module no file
 *   holds and no import path names (identified by its URI): its imports name modules from the
 *   project root, as it has no folder to climb from.
 * - Any other document that isn't a file (a std module shown read-only) is left to the features
 *   that need no program, as the program holds that module under its own id already.
 *
 * - The project's packages are laid out by its files as the editor has them (`editorView`): its
 *   manifest and lockfile, open or not, decide them, and they place every open document, a
 *   dependency's vendored file among them. The program and the documents (locations.ts) both read
 *   that view, so they never disagree. Its layout is kept by the root's manifest and lockfile as
 *   the editor has them (`layoutOf`), and read anew where a load finds what else it read no
 *   longer stands (`standingView`): every file and folder the layout asked of
 *   (project/project-files.ts `readings`), each package's list of files among them, so a module
 *   added to a linked library is found. Only whoever is ahead of a load asks that (`standingView`): placing a document reads the
 *   layout the last load left, reading of the files the root's manifest and lockfile alone.
 *
 * A program says whether it is current the same way: by a reading of every file its load asked
 * of, found or not, and by its layout's. So files made, changed or deleted outside the editor
 * are seen at the next pass that asks (language-service/workspace.ts `refresh`), with nothing
 * told of them. What lies
 * under the open documents is the files its app gave (served-projects.ts): `ista lsp`'s read a
 * file's text again only once it changes (project/files/disk-files.ts `keptDiskFiles`), so a
 * build reads only what moved on disk, and reuses the tree of every file left alike.
 */

import { join } from 'pathe';
import type { ModuleId } from '../../compiler/program/module-ids.ts';
import type { LocatedModule } from '../../compiler/program/program.ts';
import { memo } from '../../foundation/structures/memo/index.ts';
import { fileOfModule, type ProjectPlace } from '../../project/file-loader.ts';
import { lockFileName, manifestFileName } from '../../project/package-root.ts';
import { packageLayoutOf } from '../../project/packages/layout-reading.ts';
import type { PackageReading } from '../../project/packages/manifests.ts';
import { noPackages, type PackageLayout } from '../../project/packages/package-layout.ts';
import { loadProject, type ProjectOptions } from '../../project/project.ts';
import { overlaidFiles, type ProjectFiles, type Readings } from '../../project/project-files.ts';
import { findProjectSources } from '../../project/sources.ts';
import type { OpenTexts, ProgramLoader } from '../language-service/workspace.ts';

/** The project's files as the editor has them, and the packages they lay out. */
interface EditorView {
  readonly files: ProjectFiles;
  readonly packages: PackageLayout;
  /** The files the open documents stand for. */
  readonly openFiles: readonly string[];
}

/** The root package's own open texts, by set of open texts and root: they place no copy's. */
const ownTexts = new WeakMap<OpenTexts, Map<string, ReadonlyMap<string, string>>>();

/** Each set of open texts' view, by root, then the layout placing it: both are replaced, never changed. */
const views = new WeakMap<OpenTexts, Map<string, WeakMap<PackageLayout, EditorView>>>();

/**
 * The project at `root` as the editor has it, `open` laid over its files. The root package's own
 * documents are placed first, as they alone can change which packages there are; the packages
 * those files lay out (`layoutOf`) then place every document.
 * A manifest's constants' calls run on `sideRunner`, a server's one.
 *
 * Its layout is the one the last load left, which the files may have moved under since: only
 * for placing the documents of the program last loaded. Whoever asks ahead of a load, or with
 * none, takes `standingView`.
 */
export function editorView(
  root: string,
  open: OpenTexts,
  { files, sideRunner }: PackageReading,
): EditorView {
  const byRoot = memo(ownTexts, open, () => new Map<string, ReadonlyMap<string, string>>());
  const own = memo(byRoot, root, () =>
    openFilesOf(open, { root, cwd: root, packages: noPackages }),
  );
  const packages = layoutOf(root, own, { files, sideRunner });
  const byRootOfView = memo(
    views,
    open,
    () => new Map<string, WeakMap<PackageLayout, EditorView>>(),
  );
  const byLayout = memo(byRootOfView, root, () => new WeakMap<PackageLayout, EditorView>());
  return memo(byLayout, packages, () => {
    const texts = openFilesOf(open, { root, cwd: root, packages });
    return { files: overlaidFiles(texts, files), packages, openFiles: [...texts.keys()] };
  });
}

/**
 * `editorView` of a layout that stands: the one kept for `root` is first forgotten where what it
 * read of the files no longer does. A load's, and a root's that no project loads for.
 */
export function standingView(root: string, open: OpenTexts, reading: PackageReading): EditorView {
  const layouts = layoutsOf(reading);
  if (layouts.get(root)?.read.isCurrent() === false) {
    layouts.delete(root);
  }
  return editorView(root, open, reading);
}

/** A layout as it was read: from which texts of the manifest and lockfile, and whether the rest stands. */
interface LayoutRead {
  readonly texts: string;
  readonly packages: PackageLayout;
  readonly read: Pick<Readings, 'isCurrent' | 'paths'>;
}

/** Each root's layout, by the runner and the files it was read on: two projects at one root share none. */
const layoutsOn = new WeakMap<
  ProjectOptions['sideRunner'],
  WeakMap<ProjectFiles, Map<string, LayoutRead>>
>();

/** The layouts kept of what `reading` reads, by root. */
function layoutsOf({ files, sideRunner }: PackageReading): Map<string, LayoutRead> {
  const byFiles = memo(
    layoutsOn,
    sideRunner,
    () => new WeakMap<ProjectFiles, Map<string, LayoutRead>>(),
  );
  return memo(byFiles, files, () => new Map<string, LayoutRead>());
}

/**
 * The packages that `files`, with the root package's `open` texts over them, lay out at `root`:
 * the layout kept while the manifest and lockfile read as they did, whoever holds them. Whether
 * what else it read still stands is a load's to ask (`standingView`).
 */
function layoutOf(
  root: string,
  open: ReadonlyMap<string, string>,
  reading: PackageReading,
): PackageLayout {
  const { files, sideRunner } = reading;
  const texts = layoutTextsOf(root, overlaidFiles(open, files));
  const layouts = layoutsOf(reading);
  const kept = layouts.get(root);
  if (kept?.texts === texts) {
    return kept.packages;
  }
  const read = files.readings();
  const packages = packageLayoutOf(root, { sideRunner, files: overlaidFiles(open, read.files) });
  layouts.set(root, { texts, packages, read });
  return packages;
}

/**
 * What decides the packages at `root`, as `files` hold it: its manifest's and lockfile's texts,
 * one string, so two readings lay out alike when they are equal.
 */
function layoutTextsOf(root: string, files: ProjectFiles): string {
  return [manifestFileName, lockFileName]
    .map((name) => join(root, name))
    .map((file) => (files.isFile(file) ? files.read(file) : '\0none'))
    .join('\0');
}

/** The open texts that `place` puts in files, by file. */
function openFilesOf(open: OpenTexts, place: ProjectPlace): ReadonlyMap<string, string> {
  return new Map(
    [...open].flatMap(([module, text]) => {
      const file = fileOfModule(module, place);
      return file === undefined ? [] : [[file, text] as const];
    }),
  );
}

/** The loader of the project at `root`, its constants' calls run on `sideRunner`. */
export function projectProgramLoader(root: string, reading: PackageReading): ProgramLoader {
  return (open, previous) => {
    const { files, packages, openFiles } = standingView(root, open, reading);
    const layout = layoutsOf(reading).get(root);
    const read = files.readings();
    const roots = [...findProjectSources(root, read.files), ...openFiles];
    const { program } = loadProject(root, roots, {
      files: read.files,
      packages,
      previous,
      buffers: unsavedBuffers(open),
      sideRunner: reading.sideRunner,
    });
    return {
      program,
      isCurrent: () => read.isCurrent() && layout?.read.isCurrent() !== false,
      paths: () => [...read.paths(), ...(layout?.read.paths() ?? [])],
    };
  };
}

/** The scheme of an editor's documents not saved to a file yet. */
const unsavedScheme = 'untitled:';

/** The open documents that are unsaved buffers, as modules of their own. */
function unsavedBuffers(open: OpenTexts): readonly LocatedModule[] {
  return [...open].flatMap(([id, text]) =>
    id.startsWith(unsavedScheme) ? [buffer(id, text)] : [],
  );
}

function buffer(id: ModuleId, text: string): LocatedModule {
  return { id, label: id, read: () => text };
}
