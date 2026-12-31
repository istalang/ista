/**
 * The builds of a session (docs/arch/playground.md, Builds), numbered as they are made: the
 * one in use, the one offered beside it, and what the last one made said.
 *
 * - **A build that fails leaves the last good one in use,** marked stale: what runs is then of
 *   older texts than the diagnostics shown.
 * - **A new good build is offered,** to switch to or stay; whether it is taken at once instead,
 *   nothing having run, is its session's to say (`take`). One alike the build in use (the same
 *   files and host modules, a text put back as it was) is none to switch to, and offers nothing.
 * - **The project is said as the last build read it,** which may have failed or be only offered:
 *   what a person's files are is no matter of which build runs.
 * - **A build under way is said,** from when its shell begins making it until the making ends: a
 *   project's takes seconds, in which a page would else show the old one as current.
 * - Whoever makes a build gives it (session.ts `made`): a shell's, of its workspace's program
 *   (build/program-builds.ts).
 */

import type { InputChecks } from '../build/input-check.ts';
import type { BuildMade, ProjectRead } from '../build/program-builds.ts';
import type { BuildShown, ProjectShown } from '../protocol/build-shown.ts';
import type { CommandOf } from '../protocol/page-commands.ts';
import type { EventOf } from '../protocol/page-events.ts';
import type { StartedBy } from '../protocol/ran-by.ts';

/** A build that can run, with its number. */
export type BuildHeld = Extract<BuildMade, { kind: 'built' }> & { readonly number: number };

/** How a start begins, or why not. */
type StartKind =
  | { readonly refused: string }
  | {
      readonly refused?: undefined;
      /** Whether it runs in a context made for it; live code is a run of its own. */
      readonly inContext: boolean;
      readonly isMain: boolean;
      /** Whether it begins the run that lives anew, as `main` does. */
      readonly isAnew: boolean;
    };

/** What a start is asked beside. */
interface StartBeside {
  readonly by: StartedBy;
  /** Whether a run lives. */
  readonly isLive: boolean;
  readonly check: InputChecks['arguments'] | undefined;
}

/**
 * How the start `asked` of `build` begins: where its function runs (§17.3), as the interface
 * marks it.
 *
 * - One into a context has its arguments checked here, since the call's own end is nobody's
 *   answer: a person hears at once what was unfit.
 * - Only a person begins a run anew. A stand-in is itself made anew with the run, so one that
 *   starts `main` as it connects would begin the next for ever.
 */
export function startKind(
  build: BuildHeld,
  asked: CommandOf<'start'>,
  { by, isLive, check }: StartBeside,
): StartKind {
  const { function: function_ } = asked;
  const start = build.interface.starts.find(({ key }) => key === function_);
  if (start === undefined) {
    return { refused: `The program has no start keyed '${function_}'.` };
  }
  const isMain = function_ === build.main;
  const isAnew = isMain && isLive;
  if (isAnew && by !== 'person') {
    return { refused: 'A run lives, and only a person begins it anew.' };
  }
  const inContext = start.mark === 'ista';
  const unfit = inContext ? check?.(function_, asked.arguments) : undefined;
  return unfit === undefined
    ? { inContext, isMain, isAnew }
    : { refused: `Nothing was started. ${unfit}` };
}

/** The files of `project` as a page reads them: their texts are asked for one at a time. */
const filesShown = ({ files }: ProjectRead): ProjectShown['files'] =>
  files.map(({ text: _, ...file }) => file);

export class Builds {
  #latest = 0;
  #last: BuildMade | undefined;
  #taken: BuildHeld | undefined;
  #offered: BuildHeld | undefined;
  /** The project as a build last read it: one that found no program to build read none. */
  #project: ProjectRead | undefined;

  /** The build in use. */
  get taken(): BuildHeld | undefined {
    return this.#taken;
  }

  get offered(): BuildHeld | undefined {
    return this.#offered;
  }

  /** The newest build that can run: the one offered, else the one in use. */
  get newest(): BuildHeld | undefined {
    return this.#offered ?? this.#taken;
  }

  #making = false;

  /**
   * What `make` makes, a build said under way until the making ends, however it ends: `told`
   * tells the pages as it begins, and as it ends where it failed, which gave nothing to tell with.
   */
  async making(make: () => BuildMade | Promise<BuildMade>, told: () => void): Promise<BuildMade> {
    this.#making = true;
    told();
    let build: BuildMade | undefined;
    try {
      build = await make();
    } finally {
      this.#making = false;
      if (build === undefined) {
        told();
      }
    }
    return build;
  }

  /** `build` was made: the last one, and the one offered if it can run and differs from the one in use. */
  made(build: BuildMade): void {
    this.#latest += 1;
    this.#last = build;
    this.#project = build.project ?? this.#project;
    if (build.kind === 'built') {
      const held = { ...build, number: this.#latest };
      // Alike by what its maker tells builds apart by; one that says nothing is alike none.
      const isAlike = held.told !== undefined && held.told === this.#taken?.told;
      this.#offered = isAlike ? undefined : held;
    }
  }

  /** Takes the offered build into use; whether one was offered. */
  take(): boolean {
    if (this.#offered === undefined) {
      return false;
    }
    this.#taken = this.#offered;
    this.#offered = undefined;
    return true;
  }

  /** The builds as a page reads them. */
  shown(): EventOf<'build'> {
    const shown = (build: BuildHeld | undefined): BuildShown | undefined =>
      build && {
        number: build.number,
        interface: build.interface,
        main: build.main,
        ...(build.project && { files: filesShown(build.project) }),
      };
    return {
      kind: 'build',
      taken: shown(this.#taken),
      offered: shown(this.#offered),
      project: this.#project && {
        ...this.#project,
        files: filesShown(this.#project),
      },
      latest: this.#latest,
      stale: this.#last?.kind === 'failed' && this.#taken !== undefined,
      making: this.#making,
      diagnostics: this.#last?.diagnostics ?? [],
    };
  }
}
