/**
 * A page's program: one document in a workspace of its own, held by the language server's
 * projects, and its build. One home for what the session's worker builds (session-host.ts) and
 * what a test of a page's examples builds, so "builds as the page builds it" is one recipe.
 *
 * A side program (a constant's call) runs where this does, bounded by its fuel.
 */

import { sideProgramRunner } from '@istalang/ista/compiler';
import { memoryFiles, type ServedProjects, servedProjects } from '@istalang/ista/language-server';
import { builtFromWorkspace, type WorkspaceBuild } from '@istalang/ista/playground';
import { stdNatives } from '@istalang/ista/stdlib';
import { programDocument, programFile, workspaceRoot } from './workspace-document.ts';

/** A page's program, as its language server and its builds hold it. */
export interface PageProgram {
  /** The projects a language server serves it from. */
  readonly projects: ServedProjects;
  /** The checked program as it stands: another object once a text changed. */
  readonly checked: () => unknown;
  /** Its build as it stands, with the file it is of. */
  readonly built: () => {
    readonly build: WorkspaceBuild;
    readonly path: string;
    readonly module: string;
  };
}

/** A page's program, its text `text` until a language server's client edits it. */
export function pageProgram(text = ''): PageProgram {
  const sideRunner = sideProgramRunner(stdNatives);
  const projects = servedProjects(workspaceRoot, {
    files: memoryFiles(new Map([[programFile, text]])),
    sideRunner,
  });
  const held = () => projects.of(programDocument);
  return {
    projects,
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
