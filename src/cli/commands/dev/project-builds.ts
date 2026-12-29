/**
 * The builds `ista dev` makes of a project's program as its files change
 * (docs/work/playground/design.md §2.1), and the project's sources as its page shows them.
 *
 * - **The language service's workspace is the one owner of the texts** (editor/lsp/
 *   served-projects.ts), here with none open: the disk's. A build is of the program it checked,
 *   so a file left alike is read, parsed and checked once for all the builds it lasts through.
 * - **A build is made only of what moved:** each is told by its source files' digests and its
 *   host modules, and one alike the last is not made again. Whoever watches the disk may ask at
 *   any change in the project's folders, a file of no module's among them.
 * - **The entry is asked again at every build,** as its manifest, which names the program's root
 *   and lists its host modules, changes like any file. A manifest that doesn't read keeps the
 *   last entry it gave: the build then fails on the manifest's own diagnostics, placed in it.
 * - A source is shown by the path the build names it, and only a file of the last build's is:
 *   the page asks by a name the session gave it, never by a path of its own making.
 */

import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { ModuleId } from '../../../compiler/program/module-ids.ts';
import type { SideProgramRunner } from '../../../definition/run/side-programs.ts';
import { fileOfUri, type ServedProject } from '../../../editor/lsp/locations.ts';
import { editorView } from '../../../editor/lsp/project-loader.ts';
import { type ServedProjects, servedProjects } from '../../../editor/lsp/served-projects.ts';
import { sourceShown } from '../../../playground/build/source-shown.ts';
import { builtFromWorkspace } from '../../../playground/build/workspace-build.ts';
import type { Commands } from '../../../playground/protocol/page-commands.ts';
import type { BuildMade } from '../../../playground/session/builds.ts';
import { hostFileOf } from '../../../project/packages/host-files.ts';
import type { ProjectFiles } from '../../../project/project-files.ts';
import { type EntryFile, entryLocation } from '../../compile-entry.ts';
import { addressOf } from '../../hosts/program-hosts.ts';

/** A source file of a build: the module it is, by the path the build names it. */
interface SourceFile {
  readonly module: ModuleId;
  /** Where it is on disk. */
  readonly file: string | undefined;
  readonly digest: string;
}

const digestOf = (text: string): string => createHash('sha256').update(text).digest('hex');

const failed = (message: string): BuildMade => ({
  kind: 'failed',
  diagnostics: [{ severity: 'error', message }],
  hosts: [],
});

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
  #located: EntryFile;
  #sources: ReadonlyMap<string, SourceFile> = new Map();
  /** What the last build was told by; undefined before the first. */
  #last: string | undefined;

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
  }

  /** The folder of the program's package. */
  get root(): string {
    return this.#located.root;
  }

  /** Every file the last build read, where each is on disk. */
  get files(): readonly string[] {
    return [...this.#sources.values()].flatMap(({ file }) => (file === undefined ? [] : [file]));
  }

  /** The program built as the disk stands; undefined where nothing a build is told by moved. */
  build(): BuildMade | undefined {
    const reading = { files: this.#files, sideRunner: this.#sideRunner };
    const location = entryLocation(
      { cwd: this.#cwd, files: this.#files },
      this.#entry,
      this.#sideRunner,
    );
    if (location.kind === 'unnamed') {
      return this.#unlessAlike(location.message, () => failed(`The package's ${location.message}`));
    }
    this.#located = location.kind === 'located' ? location : this.#located;
    const { root, path, listed } = this.#located;
    const project = this.#projects.of(pathToFileURL(resolve(this.#cwd, path)).href);
    project.workspace.filesChanged();
    this.#sources = sourcesOf(project);
    const { packages } = editorView(root, project.workspace.openTexts, reading);
    const hosts = (listed?.hosts ?? []).map((host) => {
      const found = hostFileOf(host, { root, cwd: root, packages }, this.#files);
      return typeof found === 'string' ? host : addressOf(host, found.file, found.copy);
    });
    const files = [...this.#sources].map(([file, { module, digest }]) => ({
      path: file,
      module,
      digest,
    }));
    return this.#unlessAlike(JSON.stringify([path, files, hosts]), () => {
      const entry = project.documents.moduleOf(pathToFileURL(resolve(this.#cwd, path)).href);
      const built = builtFromWorkspace(project.workspace, entry, this.#sideRunner);
      const unfit = hosts.filter((host) => typeof host === 'string');
      if (unfit.length === 0) {
        return { ...built, hosts: hosts.filter((host) => typeof host !== 'string'), files };
      }
      // The manifest's own check places a host that is no file; said here only where it didn't,
      // the list being the last one a manifest that reads no more gave.
      const { diagnostics } = built;
      const isSaid = diagnostics.some(({ severity }) => severity === 'error');
      const unlisted = failed(
        `The program lists a host module that is no file: ${unfit.join(', ')}.`,
      );
      return {
        kind: 'failed',
        diagnostics: isSaid ? diagnostics : [...diagnostics, ...unlisted.diagnostics],
        hosts: [],
        files,
      };
    });
  }

  /** The text of the source the last build names `file`, and its highlighted spans. */
  readonly source = ({ file }: Commands['source']['command']): Commands['source']['result'] => {
    const source = this.#sources.get(file);
    const project = this.#projects.of(pathToFileURL(resolve(this.#cwd, this.#located.path)).href);
    const shown = source && sourceShown(project.workspace, source.module);
    if (shown === undefined) {
      throw new Error(`The program holds no source file '${file}'.`);
    }
    return shown;
  };

  /** What `make` gives, where `told` is another than the last build's; undefined otherwise. */
  #unlessAlike(told: string, make: () => BuildMade): BuildMade | undefined {
    if (told === this.#last) {
      return undefined;
    }
    this.#last = told;
    return make();
  }
}

/** The source files of `project`'s program as it stands, the std's left out, by each one's path. */
function sourcesOf({ workspace, documents }: ServedProject): ReadonlyMap<string, SourceFile> {
  return new Map(
    [...workspace.program.modules.values()]
      .filter(({ isStd }) => !isStd)
      .map(({ id, tree }) => [
        tree.source.path,
        { module: id, file: fileOfUri(documents.uriOf(id)), digest: digestOf(tree.source.text) },
      ]),
  );
}
