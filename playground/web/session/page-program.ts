/**
 * A page's program: a project in a workspace of its own, held by the language server's projects,
 * its files the editor's documents or, with no editor, laid with the rest an example gives, and
 * its builds, made as every shell's are (the toolchain's `ProgramBuilds`). One home for what the session's worker builds
 * (session-host.ts) and what a test of a page's examples builds, so "builds as the page builds
 * it" is one recipe.
 *
 * A side program (a constant's call) runs where this does, bounded by its fuel.
 */

import { sideProgramRunner } from '@istalang/ista/compiler';
import { memoryFiles, type ServedProjects, servedProjects } from '@istalang/ista/language-server';
import {
  type BuildMade,
  type BuildToMake,
  type HostAddress,
  type ProgramAsked,
  ProgramBuilds,
  type TextsRead,
  textsOfProgram,
} from '@istalang/ista/playground';
import { stdNatives } from '@istalang/ista/stdlib';
import { type Example, hostsOf } from '../examples/examples.ts';
import { programDocument, programPath, projectFile, workspaceRoot } from './workspace-document.ts';

/** A page's program, as its language server and its builds hold it. */
export interface PageProgram {
  /** The projects a language server serves it from. */
  readonly projects: ServedProjects;
  /** Lays `files` around the program, by path from its root, in place of those that were. */
  readonly lay: (files: Readonly<Record<string, string>>) => void;
  /**
   * Its build as it stands, to run with `hosts`, for the example `named`; undefined where its
   * texts, its hosts and its example are those of the build before.
   */
  readonly pending: (hosts: readonly HostAddress[], named?: string) => BuildToMake | undefined;
  /** Its texts as they stand, as a build of them for `hosts` and `named` would be told; nothing is built. */
  readonly texts: (hosts: readonly HostAddress[], named?: string) => TextsRead;
  /** A source file of its last build, as a page shows one. */
  readonly source: ProgramBuilds['source'];
}

/**
 * A page's program, its text `text` until a language server's client edits it, among `files`, an
 * example's others.
 */
export function pageProgram(text = '', files: Readonly<Record<string, string>> = {}): PageProgram {
  const sideRunner = sideProgramRunner(stdNatives);
  // Read as it stands at each asking (`memoryFiles`), so another example's files are laid in it,
  // and a workspace's program is loaded again by the texts it read alone.
  const texts = new Map<string, string>();
  const projects = servedProjects(workspaceRoot, { files: memoryFiles(texts), sideRunner });
  const builds = new ProgramBuilds(sideRunner);
  const lay = (others: Readonly<Record<string, string>>) => {
    const program = texts.get(projectFile(programPath)) ?? text;
    texts.clear();
    for (const [path, its] of Object.entries(others)) {
      texts.set(projectFile(path), its);
    }
    // After the others: the program's file is the editor's, whatever an example lays at its path.
    texts.set(projectFile(programPath), program);
  };
  lay(files);
  const asked = (hosts: readonly HostAddress[], named: string | undefined): ProgramAsked => {
    const { workspace, documents } = projects.of(programDocument);
    return {
      workspace,
      entry: documents.moduleOf(programDocument),
      hosts,
      ...(named !== undefined && { named }),
    };
  };
  return {
    projects,
    lay,
    pending: (hosts, named) => builds.pending(asked(hosts, named)),
    texts: (hosts, named) => textsOfProgram(asked(hosts, named)),
    source: builds.source,
  };
}

/** `example` built as a page builds it when it opens with it, to run with its host modules. */
export function exampleBuild(example: Example): BuildMade {
  const make = pageProgram(example.text, example.files).pending(hostsOf(example), example.id);
  if (make === undefined) {
    throw new Error("A program's first build is alike none before it.");
  }
  return make();
}
