/**
 * The builds of a session (docs/arch/playground.md, Builds), numbered as they are made: the
 * one in use, the one offered beside it, and what the last one made said.
 *
 * - **A build that fails leaves the last good one in use,** marked stale: what runs is then of
 *   older texts than the diagnostics shown.
 * - **A new good build is offered,** to switch to or stay; whether it is taken at once instead,
 *   nothing having run, is its session's to say (`take`). One alike the build in use (the same
 *   files and host modules, a text put back as it was) is none to switch to, and offers nothing.
 * - **A build under way is said,** from when its shell begins making it until the making ends: a
 *   project's takes seconds, in which a page would else show the old one as current.
 * - Whoever makes a build gives it (session.ts `made`): a shell's, of its workspace's program
 *   (build/program-builds.ts).
 */

import type { BuildMade } from '../build/program-builds.ts';
import type { BuildShown, EventOf } from '../protocol/page-events.ts';

/** A build that can run, with its number. */
export type BuildHeld = Extract<BuildMade, { kind: 'built' }> & { readonly number: number };

export class Builds {
  #latest = 0;
  #last: BuildMade | undefined;
  #taken: BuildHeld | undefined;
  #offered: BuildHeld | undefined;

  /** The build in use. */
  get taken(): BuildHeld | undefined {
    return this.#taken;
  }

  get offered(): BuildHeld | undefined {
    return this.#offered;
  }

  /** Whether a build is under way. */
  making = false;

  /** `build` was made: the last one, and the one offered if it can run and differs from the one in use. */
  made(build: BuildMade): void {
    this.#latest += 1;
    this.#last = build;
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
    const running = new Map(this.#taken?.files?.map(({ path, digest }) => [path, digest]));
    const shown = (build: BuildHeld | undefined): BuildShown | undefined =>
      build && {
        number: build.number,
        interface: build.interface,
        main: build.main,
        ...(build.files === undefined
          ? {}
          : {
              files: build.files.map(({ path, module, digest }) => ({
                path,
                module,
                changed: running.get(path) !== digest,
              })),
            }),
      };
    return {
      kind: 'build',
      taken: shown(this.#taken),
      offered: shown(this.#offered),
      latest: this.#latest,
      stale: this.#last?.kind === 'failed' && this.#taken !== undefined,
      making: this.making,
      diagnostics: this.#last?.diagnostics ?? [],
    };
  }
}
