/**
 * A page's program: one document in a workspace of its own, held by the language server's
 * projects, with the other files its example gives, and its build. One home for what the session's worker builds (session-host.ts) and
 * what a test of a page's examples builds, so "builds as the page builds it" is one recipe.
 *
 * A side program (a constant's call) runs where this does, bounded by its fuel.
 */

import { sideProgramRunner } from '@istalang/ista/compiler';
import { memoryFiles, type ServedProjects, servedProjects } from '@istalang/ista/language-server';
import { builtFromWorkspace, type WorkspaceBuild } from '@istalang/ista/playground';
import { stdNatives } from '@istalang/ista/stdlib';
import { programDocument, programFile, projectFile, workspaceRoot } from './workspace-document.ts';

/** A page's program, as its language server and its builds hold it. */
export interface PageProgram {
  /** The projects a language server serves it from. */
  readonly projects: ServedProjects;
  /** Lays `files` around the program, by path from its root, in place of those that were. */
  readonly lay: (files: Readonly<Record<string, string>>) => void;
  /** The checked program as it stands: another object once a text changed. */
  readonly checked: () => unknown;
  /** Its build as it stands, with the file it is of. */
  readonly built: () => {
    readonly build: WorkspaceBuild;
    readonly path: string;
    readonly module: string;
  };
}

/**
 * A page's program, its text `text` until a language server's client edits it, among `files`, an
 * example's others.
 */
export function pageProgram(text = '', files: Readonly<Record<string, string>> = {}): PageProgram {
  const sideRunner = sideProgramRunner(stdNatives);
  // Read as it stands at each asking (`memoryFiles`), so another example's files are laid in it.
  const texts = new Map<string, string>();
  const projects = servedProjects(workspaceRoot, { files: memoryFiles(texts), sideRunner });
  const held = () => projects.of(programDocument);
  const lay = (others: Readonly<Record<string, string>>) => {
    const program = texts.get(programFile) ?? text;
    texts.clear();
    for (const [path, its] of Object.entries(others)) {
      texts.set(projectFile(path), its);
    }
    // After the others: the program's file is the editor's, whatever an example lays at its path.
    texts.set(programFile, program);
    for (const { workspace } of projects.all()) {
      workspace.filesChanged();
    }
  };
  lay(files);
  return {
    projects,
    lay,
    checked: () => held().workspace.program,
    built: () => {
      const { workspace, documents } = held();
      const module = documents.moduleOf(programDocument);
      return {
        build: builtFromWorkspace(workspace, module, sideRunner),
        path: programFile,
        module,
      };
    },
  };
}
