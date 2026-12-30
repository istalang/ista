/**
 * The builds of a session (docs/arch/playground.md, Builds), numbered as they are made: the
 * one in use, the one offered beside it, and what the last one made said.
 *
 * - **A build that fails leaves the last good one in use,** marked stale: what runs is then of
 *   older texts than the diagnostics shown.
 * - **A new good build is offered,** to switch to or stay; whether it is taken at once instead,
 *   nothing having run, is its session's to say (`take`).
 * - Whoever makes a build gives it (session.ts `made`): a shell's, of its workspace's program
 *   (build/program-builds.ts).
 */

import type { InputChecks } from '../build/input-check.ts';
import type { BuildMade } from '../build/program-builds.ts';
import type { JsonText } from '../protocol/json-text.ts';
import type { BuildShown, EventOf } from '../protocol/page-events.ts';

/** A build that can run, with its number. */
export type BuildHeld = Extract<BuildMade, { kind: 'built' }> & { readonly number: number };

/** How a start begins: live code as a run of its own, or in a context made for it; or why not. */
type StartKind =
  | { readonly refused: string }
  | { readonly refused?: undefined; readonly inContext: boolean };

/**
 * How the start keyed `function_` of `build` begins, given `passed`: where its function runs
 * (§17.3), as the interface marks it. One into a context has its arguments checked here, by
 * `check`, since the call's own end is nobody's answer: a person hears at once what was unfit.
 */
export function startKind(
  build: BuildHeld,
  check: InputChecks['arguments'] | undefined,
  function_: string,
  passed: JsonText,
): StartKind {
  const start = build.interface.starts.find(({ key }) => key === function_);
  if (start === undefined) {
    return { refused: `The program has no start keyed '${function_}'.` };
  }
  const inContext = start.mark === 'ista';
  const unfit = inContext ? check?.(function_, passed) : undefined;
  return unfit === undefined ? { inContext } : { refused: `Nothing was started. ${unfit}` };
}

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
