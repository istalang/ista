/**
 * The projects a language server serves (proposal 18, §13.2): one per package root, each with its
 * own workspace and documents, as a nested package's modules are no modules of the package holding
 * its folder (`/pkg` names each package's own). A document belongs to the nearest package root
 * above its file, where a vendored or linked copy's folder belongs to the package that links it;
 * to the workspace folder's package where no manifest is above it; and a document that is no file
 * (a std module, an unsaved buffer) to the workspace folder's. A project is made when a document
 * first belongs to it, and kept for the server's life.
 *
 * - An open document stays the project's it was opened in, as the module it was opened as, until
 *   it closes (`opened`, `closed`): its text lives in that project's workspace under that module,
 *   so a layout that since places its file elsewhere (a file added to a linked library, opened
 *   before the linking package's next pass) or places nothing (a manifest halfway typed) must not
 *   send its edits and requests where no text of it is. It is a fact of the opening, kept as one
 *   record, never read again off the layout. So a project that comes to link such a file reads
 *   it as saved, not its open text, until the document is opened again.
 *
 * - A copy's folder holds a manifest of its own, which on disk alone reads as a package root. Which
 *   package links it is what that package's layout says (editorView), so each package root above
 *   the nearest is asked, nearest first, and then the workspace folder's, which a `Path` link may
 *   reach beside its tree (`../shared`), whether its loader serves the file as one of its copies'
 *   modules (file-loader.ts `fileModuleOf`): the same answer the loader gives the program.
 * - Asking makes no project: a root is read through its project's open texts where it has one,
 *   else through the server's files alone. It is asked afresh for every request, as which roots
 *   lie above a file is the server's files' to say. A root with a project is seen by the layout
 *   its last load left; one with none has no load to ask whether its layout stands, so the
 *   asking does (project-loader.ts `standingView`).
 */

import { dirname } from 'pathe';
import type { InitializeParams } from 'vscode-languageserver';
import { type ModuleId, packageOfModule } from '../../compiler/program/module-ids.ts';
import { rootCopy } from '../../foundation/language/names/package-paths.ts';
import { memo } from '../../foundation/structures/memo/index.ts';
import { fileModuleOf } from '../../project/file-loader.ts';
import { manifestRootOf, packageRootOf } from '../../project/package-root.ts';
import type { PackageReading } from '../../project/packages/manifests.ts';
import type { ProjectFiles } from '../../project/project-files.ts';
import { Workspace } from '../language-service/workspace.ts';
import {
  fileOfUri,
  type OpenDocuments,
  projectDocuments,
  type ServedProject,
} from './locations.ts';
import { editorView, projectProgramLoader, standingView } from './project-loader.ts';

/** The projects of one server, each found by a document's URI. */
export interface ServedProjects {
  /** The project the document at `uri` belongs to: the one it is open in, while it is open. */
  readonly of: (uri: string) => ServedProject;
  /** The document at `uri` is open from now on, in its project as it is placed now. */
  readonly opened: (uri: string) => ServedProject;
  /** The document at `uri` is open no more. */
  readonly closed: (uri: string) => void;
  /** Every project made so far. */
  readonly all: () => readonly ServedProject[];
}

/**
 * The projects of a server for what a client opened: the package its first workspace folder lies
 * in (package-root.ts), or `cwd`'s when it names none, as a server run in a project's directory.
 */
export function openedProjects(
  { workspaceFolders, rootUri }: Pick<InitializeParams, 'workspaceFolders' | 'rootUri'>,
  cwd: string,
  reading: PackageReading,
): ServedProjects {
  const uri = workspaceFolders?.[0]?.uri ?? rootUri;
  const opened = uri === undefined || uri === null ? undefined : fileOfUri(uri);
  return servedProjects(packageRootOf(opened ?? cwd, reading.files), reading);
}

/**
 * The projects of a server whose workspace folder's package is at `root`, read through
 * `reading`: its files, and the side runner its constants' calls run on, so the editor shows what
 * a build reports of them.
 */
export function servedProjects(root: string, reading: PackageReading): ServedProjects {
  const byRoot = new Map<string, ServedProject>();
  const open = new Map<string, Opened>();
  const projectAt = (packageRoot: string) =>
    memo(byRoot, packageRoot, () => {
      const workspace = new Workspace(projectProgramLoader(packageRoot, reading));
      const documents = projectDocuments(
        packageRoot,
        () => workspace.openTexts,
        reading,
        openIn(open, packageRoot),
      );
      return { workspace, documents };
    });
  /**
   * How the package at `packageRoot` is seen now, making no project for it: through its project's
   * open texts, else the server's files alone, read afresh, as nothing keeps such a root's view.
   */
  const viewOf = (packageRoot: string) => {
    const project = byRoot.get(packageRoot);
    return project === undefined
      ? standingView(packageRoot, new Map(), reading)
      : editorView(packageRoot, project.workspace.openTexts, reading);
  };
  /** Whether the package at `packageRoot` serves `file` as a module of one of its copies. */
  const servesAsCopy = (packageRoot: string, file: string) => {
    const { files, packages } = viewOf(packageRoot);
    const found = fileModuleOf(file, { root: packageRoot, cwd: packageRoot, packages }, files);
    return typeof found !== 'string' && packageOfModule(found.id) !== rootCopy;
  };
  /** The root of the package `file` belongs to; undefined where no manifest is above it. */
  const packageRootOfFile = (file: string) => {
    const nearest = manifestRootOf(dirname(file), reading.files);
    const enclosing = nearest === undefined ? [] : enclosingRootsOf(nearest, reading.files);
    const linking = [...enclosing, ...(nearest === root || enclosing.includes(root) ? [] : [root])];
    return linking.find((each) => servesAsCopy(each, file)) ?? nearest;
  };
  /** The root of the project a document at `uri` is placed in now. */
  const rootOf = (uri: string) => {
    const file = fileOfUri(uri);
    return (file === undefined ? undefined : packageRootOfFile(file)) ?? root;
  };
  return {
    of: (uri) => projectAt(open.get(uri)?.root ?? rootOf(uri)),
    opened: (uri) => {
      open.delete(uri);
      const packageRoot = rootOf(uri);
      const project = projectAt(packageRoot);
      open.set(uri, { root: packageRoot, module: project.documents.moduleOf(uri) });
      return project;
    },
    closed: (uri) => {
      open.delete(uri);
    },
    all: () => [...byRoot.values()],
  };
}

/** An open document as its opening placed it: its project's root, and its module there. */
interface Opened {
  readonly root: string;
  readonly module: ModuleId;
}

/** Those of `open`, each by its URI, that are the documents of the project at `root`. */
function openIn(open: ReadonlyMap<string, Opened>, root: string): OpenDocuments {
  return {
    moduleOf: (uri) => {
      const held = open.get(uri);
      return held?.root === root ? held.module : undefined;
    },
    uriOf: (module) =>
      [...open].find(([, held]) => held.root === root && held.module === module)?.[0],
  };
}

/** The package roots strictly above the package root `packageRoot`, nearest first. */
function enclosingRootsOf(packageRoot: string, files: ProjectFiles): readonly string[] {
  const roots: string[] = [];
  for (let current = packageRoot; ; ) {
    const parent = dirname(current);
    const enclosing = parent === current ? undefined : manifestRootOf(parent, files);
    if (enclosing === undefined) {
      return roots;
    }
    roots.push(enclosing);
    current = enclosing;
  }
}
