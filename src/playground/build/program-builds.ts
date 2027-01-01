/**
 * The builds a shell makes of a workspace's program as its texts change, each as a session takes
 * it (session/builds.ts), and the program's sources as a page shows them. One home for `ista dev`
 * and a page's own session: what differs between them is who holds the workspace and where the
 * host modules are, which each gives.
 *
 * - **Asking for a build is a pass** over the workspace's files (`Workspace.refresh`): the
 *   program is loaded again where what it read no longer stands, with nothing told of what
 *   changed.
 * - **A build is made only of what moved:** each is told by its source files' digests, its host
 *   modules and what its shell names it by (`told`), and one alike the last is not made again.
 * - **How the texts stand is asked without building** (`textsOfProgram`): the same reading a build is told
 *   by, of the workspace as it is now, with nothing made and nothing kept. A session sets it beside
 *   the build in use to say whether they are its own (session/builds.ts), so a shell asks at any
 *   change it hears of, a change of no module's among them.
 * - **A build is given as one to make** (`BuildToMake`): whether one will be made is known at
 *   once, the making takes seconds. So a shell says a build is under way only when one is, before
 *   the seconds are spent (session.ts `building`).
 * - **Every module of the program is a file of the build,** a library's and the std's as the
 *   author's: a page goes to a line of any of them, and tells a change of one. A build that fails read them too.
 * - A source is shown by the path the build names it, and only a file of the last build's is:
 *   a page asks by a name the session gave it, never by a path of its own making.
 */

import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import { heldPackages } from '../../compiler/program/held-packages.ts';
import { type ModuleId, stdNameOf } from '../../compiler/program/module-ids.ts';
import type { ProgramInterface } from '../../definition/formats/interface.ts';
import type { SideProgramRunner } from '../../definition/run/side-programs.ts';
import type { Workspace } from '../../editor/language-service/workspace.ts';
import { stdDocumentOf } from '../../foundation/language/well-known/std-paths.ts';
import { memo } from '../../foundation/structures/memo/index.ts';
import type { SourceText } from '../../foundation/text/source-text.ts';
import type { HostAddress } from '../../runtime/host/boundary/host-modules.ts';
import type { Commands } from '../protocol/page-commands.ts';
import type { SourceAsked } from './source-asked.ts';
import { builtFromWorkspace, type WorkspaceBuild } from './workspace-build.ts';

/** A project as a build read it. */
export interface ProjectRead {
  /** The module the program is rooted at. */
  readonly entry: string;
  /** Its packages, the linked ones among them, by their canonical paths. */
  readonly packages: ProgramInterface['packages'];
  /**
   * Each source file, a library's among them, the module it is, and its text, by which a
   * change is told and a line of it found in another build's.
   */
  readonly files: readonly {
    readonly path: string;
    readonly module: string;
    readonly text: string;
    /** Its text's digest, which tells it from another text of the file. */
    readonly digest: string;
  }[];
}

/** A program's texts as they stand, as a build of them would be told. */
export interface TextsRead {
  /** What a build of them is told by (`BuildMade.told`). */
  readonly told: string;
  /** Each source file's digest, by the path a build names it. */
  readonly digests: ReadonlyMap<string, string>;
}

/** What a build came to, of what it read. */
type BuildRead = WorkspaceBuild & {
  /** The host modules it runs with, each with where it is imported from; none where it can't run. */
  readonly hosts: readonly HostAddress[];
  /** The project it read, whatever came of it; none where nothing names a program. */
  readonly project?: ProjectRead;
};

/** A build as it is given to a session. */
export type BuildMade = BuildRead & {
  /** What tells it from another build: all it was made of, as its maker keys it. */
  readonly told: string;
};

/** No program is found to build, for `none`: what a shell asks where nothing names one. */
export interface NoProgram {
  readonly none: string;
}

/** A build still to make: something it is told by moved. */
export type BuildToMake = () => BuildMade;

/** A program a shell asks a build of. */
export interface ProgramAsked {
  /** What holds its texts, as they stand. */
  readonly workspace: Workspace;
  /** The module it is rooted at. */
  readonly entry: ModuleId;
  /** The host modules it runs with. */
  readonly hosts: readonly HostAddress[];
  /** What the shell names it by, which tells it from another of the same files and hosts. */
  readonly named?: string;
  /** Why it cannot run though it builds: a host module it lists that can't be loaded. */
  readonly unfit?: string;
  /** What stands in for its build, where what names the program does not read. */
  readonly instead?: () => WorkspaceBuild;
}

const failed = (message: string): BuildRead => ({
  kind: 'failed',
  diagnostics: [{ severity: 'error', message }],
  hosts: [],
});

/** The digest of `text`, which tells it from another text of its file. */
export const digestOfText = (text: string): string => bytesToHex(sha256(utf8ToBytes(text)));

const digests = new WeakMap<SourceText, string>();

/** The digest of a source's text, computed once for all the builds the source lasts through. */
const digestOf = (source: SourceText): string =>
  memo(digests, source, () => digestOfText(source.text));

/** The path a build names the source of the module `id` by: its file's, or a std module's document. */
function fileOf(id: ModuleId, source: SourceText): string {
  const std = stdNameOf(id);
  return std === undefined ? source.path : stdDocumentOf(std);
}

/**
 * What `asked` is told by as its workspace stands, a pass over its files first: its source files.
 * No program is no file, told by why there is none.
 */
function readOf(asked: ProgramAsked | NoProgram) {
  if ('none' in asked) {
    return { sources: [], files: [], told: asked.none };
  }
  const { workspace, hosts, named, unfit } = asked;
  workspace.refresh();
  // By path: a program holds its modules as it loaded them, a document an editor opened first, and
  // the same texts are told alike whichever of them is open.
  const sources = [...workspace.program.modules.values()]
    .map(({ id, tree }) => ({ id, tree, path: fileOf(id, tree.source) }))
    .toSorted((one, other) => (one.path < other.path ? -1 : 1));
  const files = sources.map(({ id, tree, path }) => ({
    path,
    module: id,
    digest: digestOf(tree.source),
  }));
  return { sources, files, told: JSON.stringify([named, files, hosts, unfit]) };
}

/** The texts of `asked` as its workspace stands: nothing is built, and nothing of it kept. */
export function textsOfProgram(asked: ProgramAsked | NoProgram): TextsRead {
  const { told, files } = readOf(asked);
  return { told, digests: new Map(files.map(({ path, digest }) => [path, digest])) };
}

type Read = ReturnType<typeof readOf>;
type SourceTree = Read['sources'][number];

/** `files`, each with the text of the source read of it, the one at its place in `sources`. */
const textsOf = (files: Read['files'], sources: readonly SourceTree[]): ProjectRead['files'] =>
  files.map((file, at) => ({ ...file, text: sources[at]?.tree.source.text ?? '' }));

/**
 * The source files of `asked` as its workspace stands, each with its text, and the module it is
 * rooted at: nothing is built.
 */
export function filesOfProgram(
  asked: ProgramAsked | NoProgram,
): Pick<ProjectRead, 'files'> & Partial<Pick<ProjectRead, 'entry'>> {
  const { files, sources } = readOf(asked);
  return { files: textsOf(files, sources), ...('none' in asked ? {} : { entry: asked.entry }) };
}

export class ProgramBuilds {
  readonly #sideRunner: SideProgramRunner;
  /**
   * The source files of the last build that can run, by the path it names each, as it read them:
   * the build a session has in use, whatever was tried or the workspace holds since.
   */
  #built: ReadonlyMap<string, SourceTree> = new Map();
  /** Those of the last build made, whatever came of it: a file only a failed one read is listed too. */
  #tried: ReadonlyMap<string, SourceTree> = new Map();
  /** What the last build made was told by; undefined before the first. */
  #last: string | undefined;

  /** The builds of a program whose constants are written by runs on `sideRunner`. */
  constructor(sideRunner: SideProgramRunner) {
    this.#sideRunner = sideRunner;
  }

  /**
   * The build of `asked` as its workspace stands; undefined where it would be alike the last one
   * made. Asking keeps nothing: a build asked for and never made is asked for again.
   */
  pending(asked: ProgramAsked | NoProgram): BuildToMake | undefined {
    const { told, files, sources } = readOf(asked);
    if (told === this.#last) {
      return undefined;
    }
    return () => {
      const made = 'none' in asked ? failed(asked.none) : this.#made(asked, files, sources);
      this.#last = told;
      this.#tried = new Map(sources.map((source) => [source.path, source]));
      if (made.kind === 'built') {
        this.#built = this.#tried;
      }
      return { ...made, told };
    };
  }

  /** The build of `asked`, of the `sources` read of it, each a file of `files`. */
  #made(
    { workspace, entry, hosts, unfit, instead }: ProgramAsked,
    files: Read['files'],
    sources: readonly SourceTree[],
  ): BuildRead {
    const built = instead?.() ?? builtFromWorkspace(workspace, entry, this.#sideRunner);
    const made = unfit !== undefined && built.kind === 'built' ? failed(unfit) : built;
    const project = {
      entry,
      packages: heldPackages(workspace.program),
      files: textsOf(files, sources),
    };
    return { ...made, hosts: made.kind === 'built' ? hosts : [], project };
  }

  /**
   * The text of the source `file`, as the build meant read it: a tree a build read stays that
   * build's text, so a line travels with the text it is of. A file
   * that build has none of is the other's: one only a failed attempt read is listed too.
   */
  readonly source = ({ file, of }: SourceAsked): Commands['source']['result'] => {
    const [meant, other] = of === 'inUse' ? [this.#built, this.#tried] : [this.#tried, this.#built];
    const read = meant.get(file) ?? other.get(file);
    if (read === undefined) {
      throw new Error(`The program holds no source file '${file}'.`);
    }
    return { text: read.tree.source.text };
  };
}
