/**
 * The builds of a session (docs/work/playground/design.md §2.1), numbered as they are made: the
 * one in use, the one offered beside it, and what the last one made said.
 *
 * - **A build that fails leaves the last good one in use,** marked stale: what runs is then of
 *   older texts than the diagnostics shown.
 * - **A new good build is offered,** to switch to or stay; whether it is taken at once instead,
 *   nothing having run, is its session's to say (`take`).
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

  /** `build` was made: the last one, and the one offered if it can run. */
  made(build: BuildMade): void {
    this.#latest += 1;
    this.#last = build;
    if (build.kind === 'built') {
      this.#offered = { ...build, number: this.#latest };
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
      diagnostics: this.#last?.diagnostics ?? [],
    };
  }
}
