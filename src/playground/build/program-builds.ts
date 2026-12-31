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
 *   modules and what its shell names it by (`told`, which a session tells it from the one in use
 *   by too), and one alike the last is not made again. A shell may therefore ask at any change it
 *   hears of, a change of no module's among them.
 * - **A build is given as one to make** (`BuildToMake`): whether one will be made is known at
 *   once, the making takes seconds. So a shell says a build is under way only when one is, before
 *   the seconds are spent (session.ts `building`).
 * - **Every module of the program is a file of the build,** the std's left out: a page goes to a
 *   line of any of them, and tells a change of one. A build that fails read them too.
 * - A source is shown by the path the build names it, and only a file of the last build's is:
 *   a page asks by a name the session gave it, never by a path of its own making.
 */

import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import { heldPackages } from '../../compiler/program/held-packages.ts';
import type { ModuleId } from '../../compiler/program/module-ids.ts';
import type { ProgramInterface } from '../../definition/formats/interface.ts';
import type { SideProgramRunner } from '../../definition/run/side-programs.ts';
import type { Workspace } from '../../editor/language-service/workspace.ts';
import { ownerOf } from '../../foundation/language/names/code-owner.ts';
import { memo } from '../../foundation/structures/memo/index.ts';
import type { SourceText } from '../../foundation/text/source-text.ts';
import type { HostAddress } from '../../runtime/host/boundary/host-modules.ts';
import type { Commands } from '../protocol/page-commands.ts';
import { sourceShown } from './source-shown.ts';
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
    /** Set on a file of a package the program links: no code of the person's. */
    readonly library?: true;
  }[];
}

/** A build as it is given to a session. */
export type BuildMade = WorkspaceBuild & {
  /** The host modules it runs with, each with where it is imported from; none where it can't run. */
  readonly hosts: readonly HostAddress[];
  /** The project it read, whatever came of it; none where nothing names a program. */
  readonly project?: ProjectRead;
  /** What tells it from another build: all it was made of, as its maker keys it. */
  readonly told?: string;
};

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

const failed = (message: string): BuildMade => ({
  kind: 'failed',
  diagnostics: [{ severity: 'error', message }],
  hosts: [],
});

const digests = new WeakMap<SourceText, string>();

/** The digest of a source's text, computed once for all the builds the source lasts through. */
const digestOf = (source: SourceText): string =>
  memo(digests, source, () => bytesToHex(sha256(utf8ToBytes(source.text))));

export class ProgramBuilds {
  readonly #sideRunner: SideProgramRunner;
  /** The last build's workspace and its source files, each module by the path the build names it. */
  #shown:
    | { readonly workspace: Workspace; readonly modules: ReadonlyMap<string, ModuleId> }
    | undefined;
  /** What the last build was told by; undefined before the first. */
  #last: string | undefined;

  /** The builds of a program whose constants are written by runs on `sideRunner`. */
  constructor(sideRunner: SideProgramRunner) {
    this.#sideRunner = sideRunner;
  }

  /** The modules the last build read, the std's left out. */
  get modules(): readonly ModuleId[] {
    return [...(this.#shown?.modules.values() ?? [])];
  }

  /** The build of `asked` as its workspace stands; undefined where nothing a build is told by moved. */
  pending({
    workspace,
    entry,
    hosts,
    named,
    unfit,
    instead,
  }: ProgramAsked): BuildToMake | undefined {
    workspace.refresh();
    const sources = [...workspace.program.modules.values()].filter(({ isStd }) => !isStd);
    this.#shown = {
      workspace,
      modules: new Map(sources.map(({ id, tree }) => [tree.source.path, id])),
    };
    const told = sources.map(({ id, tree }) => ({
      path: tree.source.path,
      module: id,
      digest: digestOf(tree.source),
      ...(ownerOf(id) === 'library' && { library: true as const }),
    }));
    return this.#unlessAlike(JSON.stringify([named, told, hosts, unfit]), () => {
      const built = instead?.() ?? builtFromWorkspace(workspace, entry, this.#sideRunner);
      const made = unfit !== undefined && built.kind === 'built' ? failed(unfit) : built;
      const files = told.map(({ digest: _, ...file }, at) => ({
        ...file,
        text: sources[at]?.tree.source.text ?? '',
      }));
      const project = { entry, packages: heldPackages(workspace.program), files };
      return { ...made, hosts: made.kind === 'built' ? hosts : [], project };
    });
  }

  /** No build, where no program is found to make one of, for `why`; undefined once said. */
  none(why: string): BuildToMake | undefined {
    return this.#unlessAlike(why, () => failed(why));
  }

  /** The text of the source the last build names `file`, and its highlighted spans. */
  readonly source = ({ file }: Commands['source']['command']): Commands['source']['result'] => {
    const last = this.#shown;
    const module = last?.modules.get(file);
    const shown = last && module && sourceShown(last.workspace, module);
    if (shown === undefined) {
      throw new Error(`The program holds no source file '${file}'.`);
    }
    return shown;
  };

  /** `make`, its build told by `told`, where that is another than the last build's; undefined otherwise. */
  #unlessAlike(told: string, make: () => BuildMade): BuildToMake | undefined {
    if (told === this.#last) {
      return undefined;
    }
    this.#last = told;
    return () => ({ ...make(), told });
  }
}
