/**
 * The builds of a session (docs/arch/playground.md, Builds), numbered as they are made: the
 * one in use, what the last one made said, and how the texts stand against the one in use.
 *
 * - **One build is in use, and none is offered beside it.** A build is made only while no run
 *   lives (session.ts), so a good one is taken as it is made. Rejected: a newer build offered
 *   beside a run, to switch to or stay behind, which was a second answer to "which build runs".
 * - **A build that fails leaves the last good one in use.**
 * - **How the texts stand is derived, never set** (`TextsStanding`): a shell says what its texts
 *   read as whenever they change, a build says what it read, and the two are compared at each
 *   telling. With the build in use, never with the last attempt, so text put back as that build
 *   read it is built again, and a failed attempt's diagnostics go with it.
 * - **The project is said as the last build read it,** which may have failed: what a person's
 *   files are is no matter of which build runs.
 * - **A build under way is said,** from when its shell begins making it until the making ends: a
 *   project's takes seconds, in which a page would else show the old one as current.
 * - Whoever makes a build gives it (session.ts `building`): a shell's, of its workspace's program
 *   (build/program-builds.ts).
 */

import type { BuildMade, ProjectRead, TextsRead } from '../build/program-builds.ts';
import type { ProjectShown } from '../protocol/build-shown.ts';
import type { EventOf, TextsStanding } from '../protocol/page-events.ts';

/** A build that can run, with its number. */
export type BuildHeld = Extract<BuildMade, { kind: 'built' }> & { readonly number: number };

/** The files of `project` as a page reads them: their texts are asked for one at a time. */
const filesShown = ({ files }: ProjectRead): ProjectShown['files'] =>
  files.map(({ text: _, digest: __, ...file }) => file);

/** What `build` read of its texts. */
const textsOf = ({ told, project }: BuildMade): TextsRead => ({
  told,
  digests: new Map(project?.files.map(({ path, digest }) => [path, digest])),
});

/** The files whose text is another in `now` than in `then`, one in either alone among them. */
function changedBetween(then: TextsRead['digests'], now: TextsRead['digests']): readonly string[] {
  const paths = new Set([...then.keys(), ...now.keys()]);
  return [...paths].filter((path) => then.get(path) !== now.get(path));
}

export class Builds {
  #latest = 0;
  #last: BuildMade | undefined;
  #taken: BuildHeld | undefined;
  /** The project as a build last read it: one that found no program to build read none. */
  #project: ProjectRead | undefined;
  /** The texts as they stand: as a shell last read them, or as the last build did, whichever is later. */
  #texts: TextsRead | undefined;

  /** The build in use. */
  get taken(): BuildHeld | undefined {
    return this.#taken;
  }

  /** The makings under way. */
  #making = 0;
  /** The `build` commands taken and not yet answered: each claims the session from then on. */
  #asked = 0;

  /**
   * Whether a build is asked for or being made: what is in use is about to be another, so nothing
   * starts. The claim is held from the command's taking, since a shell may wait before it makes.
   */
  get isMaking(): boolean {
    return this.#making + this.#asked > 0;
  }

  /** What `work` gives, a `build` command's doing, the session claimed for a build until it ends. */
  async asked<Result>(work: () => Promise<Result>): Promise<Result> {
    this.#asked += 1;
    try {
      return await work();
    } finally {
      this.#asked -= 1;
    }
  }

  /**
   * What `make` makes, a build said under way until the making ends, however it ends: `told`
   * tells the pages as it begins, and as it ends where it failed, which gave nothing to tell with.
   */
  async making(make: () => BuildMade | Promise<BuildMade>, told: () => void): Promise<BuildMade> {
    this.#making += 1;
    told();
    let build: BuildMade | undefined;
    try {
      build = await make();
    } finally {
      this.#making -= 1;
      if (build === undefined) {
        told();
      }
    }
    return build;
  }

  /**
   * `build` was made, of the texts as they then stood: the last one, and the one in use if it can
   * run. Whether it was taken: one alike the build in use (the same files and host modules) is not.
   */
  made(build: BuildMade): boolean {
    this.#latest += 1;
    this.#last = build;
    this.#project = build.project ?? this.#project;
    this.#texts = textsOf(build);
    if (build.kind !== 'built' || build.told === this.#taken?.told) {
      return false;
    }
    this.#taken = { ...build, number: this.#latest };
    return true;
  }

  /**
   * The texts stand as `texts` reads; whether that is another reading than the last. Once they are
   * the build in use's own again, an attempt at other texts is forgotten with its errors: they are
   * of a text that is nowhere, and a later edit would paint them on lines they are not of.
   */
  read(texts: TextsRead): boolean {
    const isMoved = texts.told !== this.#texts?.told;
    this.#texts = texts;
    if (this.#standing() === 'built') {
      this.#last = this.#taken;
    }
    return isMoved;
  }

  /** How the texts stand against the build in use; ahead of none before any was read or built. */
  #standing(): TextsStanding {
    const now = this.#texts?.told;
    if (now !== undefined && now === this.#taken?.told) {
      return 'built';
    }
    return this.#last?.kind === 'failed' && this.#last.told === now ? 'failed' : 'ahead';
  }

  /**
   * The build whose reading a page is shown, its diagnostics and its files' texts alike: the one
   * in use where the texts are its own, else the last attempt, whose errors a person looks for.
   */
  get shownOf(): 'inUse' | 'attempt' {
    return this.#standing() === 'built' ? 'inUse' : 'attempt';
  }

  /** The builds as a page reads them. */
  shown(): EventOf<'build'> {
    const taken = this.#taken;
    const texts = this.#standing();
    const inUse = taken && textsOf(taken).digests;
    return {
      kind: 'build',
      taken: taken && {
        number: taken.number,
        interface: taken.interface,
        main: taken.main,
        ...(taken.project && { files: filesShown(taken.project) }),
      },
      project: this.#project && {
        ...this.#project,
        files: filesShown(this.#project),
      },
      latest: this.#latest,
      texts,
      changed:
        texts === 'built' || inUse === undefined || this.#texts === undefined
          ? []
          : changedBetween(inUse, this.#texts.digests),
      making: this.#making > 0,
      diagnostics: (this.shownOf === 'inUse' ? taken : this.#last)?.diagnostics ?? [],
    };
  }
}
