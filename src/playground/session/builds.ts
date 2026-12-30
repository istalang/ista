/**
 * The builds of a session (docs/arch/playground.md, Builds), numbered as they are made: the
 * one in use, the one offered beside it, and what the last one made said.
 *
 * - **A build that fails leaves the last good one in use,** marked stale: what runs is then of
 *   older texts than the diagnostics shown.
 * - **A new good build is offered,** to switch to or stay; whether it is taken at once instead,
 *   nothing having run, is its session's to say (`take`). One alike the build in use (the same
 *   files and host modules, a text put back as it was) is none to switch to, and offers nothing.
 * - **A build under way is said,** from when its shell begins it until it gives it, or finds
 *   nothing moved: a project's takes seconds, in which a page would else show the old one as current.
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
  #making = false;

  /** The build in use. */
  get taken(): BuildHeld | undefined {
    return this.#taken;
  }

  get offered(): BuildHeld | undefined {
    return this.#offered;
  }

  /** A shell began a build of newer texts. */
  making(): void {
    this.#making = true;
  }

  /**
   * The build a shell began was made: the last one, and the one offered if it can run and differs
   * from the one in use. None where the shell found nothing moved.
   */
  made(build: BuildMade | undefined): void {
    this.#making = false;
    if (build === undefined) {
      return;
    }
    this.#latest += 1;
    this.#last = build;
    if (build.kind === 'built') {
      const held = { ...build, number: this.#latest };
      this.#offered = this.#taken !== undefined && alike(held, this.#taken) ? undefined : held;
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
      making: this.#making,
      diagnostics: this.#last?.diagnostics ?? [],
    };
  }
}

/** What tells one build from another: its source files' digests and its host modules. */
const told = ({ files, hosts }: BuildHeld): string | undefined =>
  files && JSON.stringify([files.map(({ path, digest }) => [path, digest]), hosts]);

/** Whether two builds are of the same texts and host modules; never where one lists no files. */
function alike(one: BuildHeld, other: BuildHeld): boolean {
  const first = told(one);
  return first !== undefined && first === told(other);
}
