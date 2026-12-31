/**
 * The builds `ista dev` makes of a project's program as its files change
 * (docs/arch/playground.md, Builds), and the project's sources as its page shows them.
 *
 * - **The language service's workspace is the one owner of the texts** (editor/lsp/
 *   served-projects.ts), here with none open: the disk's. A build is of the program it checked,
 *   so a file left alike is read, parsed and checked once for all the builds it lasts through.
 * - **What a build is, when one is made and how a source is shown are every shell's**
 *   (playground/build/program-builds.ts); here are what the disk and the manifest say of it.
 *   Whoever watches the disk only asks, at any change in the project's folders, and tells
 *   nothing of what changed: the workspace's program is kept while what it read still stands.
 * - **The entry is asked again at every build,** as its manifest, which names the program's root
 *   and lists its host modules, changes like any file. A manifest that doesn't read keeps the
 *   last entry it gave: the build then fails on the manifest's own diagnostics, placed in it.
 */

import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { diagnose } from '../../../compiler/compile.ts';
import type { SideProgramRunner } from '../../../definition/run/side-programs.ts';
import { fileOfUri, type ServedProject } from '../../../editor/lsp/locations.ts';
import { editorView, standingView } from '../../../editor/lsp/project-loader.ts';
import { type ServedProjects, servedProjects } from '../../../editor/lsp/served-projects.ts';
import { type BuildToMake, ProgramBuilds } from '../../../playground/build/program-builds.ts';
import { unbuilt } from '../../../playground/build/workspace-build.ts';
import { manifestFileName } from '../../../project/package-root.ts';
import type { ProjectFiles } from '../../../project/project-files.ts';
import { type EntryFile, entryLocation } from '../../compile-entry.ts';
import { hostAddress, listedHosts } from '../../hosts/program-hosts.ts';

/** The program a command line named: `entry`, from `cwd`, first found at `located`. */
export interface ProgramNamed {
  readonly cwd: string;
  readonly entry: string | undefined;
  readonly located: EntryFile;
}

export class ProjectBuilds {
  readonly #files: ProjectFiles;
  readonly #cwd: string;
  readonly #entry: string | undefined;
  readonly #sideRunner: SideProgramRunner;
  readonly #projects: ServedProjects;
  readonly #builds: ProgramBuilds;
  #located: EntryFile;

  /** The builds of `program`, its files read through `files`. */
  constructor(
    { cwd, entry, located }: ProgramNamed,
    files: ProjectFiles,
    sideRunner: SideProgramRunner,
  ) {
    this.#files = files;
    this.#cwd = cwd;
    this.#entry = entry;
    this.#located = located;
    this.#sideRunner = sideRunner;
    this.#projects = servedProjects(located.root, { files: this.#files, sideRunner });
    this.#builds = new ProgramBuilds(sideRunner);
  }

  /** The folder of the program's package. */
  get root(): string {
    return this.#located.root;
  }

  /**
   * Every file whose change may change the next build, where each is on disk: those the last
   * build read, and every file of the packages it links, read or not, with each one's manifest.
   * A build that fails on an import reads nothing of the library the import names, and the
   * module that mends it is made beside the library's others.
   */
  get files(): readonly string[] {
    const { documents } = this.#project();
    const read = this.#builds.modules.flatMap((module) => fileOfUri(documents.uriOf(module)) ?? []);
    // As the last build's load laid them out.
    const reading = { files: this.#files, sideRunner: this.#sideRunner };
    const { packages } = editorView(this.root, this.#project().workspace.openTexts, reading);
    const linked = [...packages.copies.values()].flatMap(({ folder, files }) =>
      [manifestFileName, ...files].map((file) => join(folder, file)),
    );
    return [...read, ...linked];
  }

  /** The text of the source the last build names by a path, and its highlighted spans. */
  get source(): ProgramBuilds['source'] {
    return this.#builds.source;
  }

  /** The build of the program as the disk stands; undefined where nothing a build is told by moved. */
  pending(): BuildToMake | undefined {
    const reading = { files: this.#files, sideRunner: this.#sideRunner };
    const location = entryLocation(
      { cwd: this.#cwd, files: this.#files },
      this.#entry,
      this.#sideRunner,
    );
    if (location.kind === 'unnamed') {
      return this.#builds.none(`The package's ${location.message}`);
    }
    this.#located = location.kind === 'located' ? location : this.#located;
    const { root, listed } = this.#located;
    const project = this.#project();
    // The project's place as its served workspace lays it out, asked whether it stands as the
    // load of this pass will ask (editor/lsp/project-loader.ts).
    const { packages } = standingView(root, project.workspace.openTexts, reading);
    const hosts = listedHosts(listed?.hosts ?? [], { root, cwd: root, packages }, this.#files);
    const unfit = hosts.flatMap((host) => ('unfit' in host ? [host.host] : []));
    return this.#builds.pending({
      workspace: project.workspace,
      entry: project.documents.moduleOf(this.#entryUri()),
      hosts: hosts.flatMap((host) => ('unfit' in host ? [] : [hostAddress(host)])),
      named: this.#located.path,
      ...(unfit.length > 0 && {
        unfit: `The program lists a host module that is no file: ${unfit.join(', ')}.`,
      }),
      // A manifest that doesn't read is no module of the program it names, so no build of that
      // program says so: its own diagnostics are the build's, the program and hosts it last
      // named kept for the build after it reads again.
      ...(location.kind === 'invalidManifest' && {
        instead: () => unbuilt(diagnose(location.program)),
      }),
    });
  }

  /** The address of the entry's document, which names its project and its module. */
  #entryUri(): string {
    return pathToFileURL(resolve(this.#cwd, this.#located.path)).href;
  }

  #project(): ServedProject {
    return this.#projects.of(this.#entryUri());
  }
}
