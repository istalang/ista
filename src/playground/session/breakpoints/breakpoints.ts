/**
 * The lines a person has the run stop at (docs/arch/playground.md, Breakpoints), kept for the
 * session's life: a clean start, a stop and a new build leave them.
 *
 * - **A line is of the newest build's text,** which is the code a person sees. As another build is
 *   made each goes where its line went (build/lines-moved.ts), so an editor open anywhere, the
 *   page's or the person's own, moves them alike.
 * - **It is a line some statement begins on,** the next that is where it was set on another.
 *   Where none follows it stands on nothing, kept: the code may yet have one there.
 * - **Before a build has the file, it is of the text it was given with** (`given`): a page restoring
 *   what it kept, of code that may hold an error, has the only text there is.
 * - **An older build that still runs stops at the same lines as they are in its text.**
 * - Kept by line, not by statement: a person sets a line, and its first statement is the one
 *   stopped at (`statementLinesOf`).
 */

import { memo } from '../../../foundation/structures/memo/index.ts';
import { linesMoved } from '../../build/lines-moved.ts';
import { statementSite } from '../../build/names-shown.ts';
import type { RecordNames } from '../../build/record-names.ts';
import type { Breakpoint, CommandOf } from '../../protocol/page-commands.ts';
import type { EventOf } from '../../protocol/page-events.ts';
import type { BuildHeld } from '../builds.ts';
import { done, heldOr } from '../commands/command-answers.ts';
import type { RunKept } from '../run/run-kept.ts';
import { Hits, type StopsAt } from './hits.ts';

type BreakpointShown = EventOf<'breakpoints'>['at'][number];

const statementLines = new WeakMap<RecordNames, ReadonlyMap<string, ReadonlyMap<number, number>>>();

/**
 * The lines statements begin on, by module, each with the column of its first: what a debugger
 * stops at of a line, whatever a block written on it begins there too.
 */
const statementLinesOf = (names: RecordNames): ReadonlyMap<string, ReadonlyMap<number, number>> =>
  memo(statementLines, names, () => {
    const lines = new Map<string, Map<number, number>>();
    for (const [index, statements] of names.statements.entries()) {
      for (const at of statements) {
        const site = statementSite(names, index, at);
        if (site !== undefined) {
          const { module, line, column } = site;
          const its = lines.get(module) ?? new Map<number, number>();
          its.set(line, Math.min(column, its.get(line) ?? column));
          lines.set(module, its);
        }
      }
    }
    return lines;
  });

const linesIn = (build: BuildHeld | undefined, module: string) =>
  build === undefined ? undefined : statementLinesOf(build.record).get(module);

const textIn = (build: BuildHeld | undefined, module: string): string | undefined =>
  build?.project?.files.find((file) => file.module === module)?.text;

/** `asked` on the first line from its own that a statement of `build` begins on. */
function placed(asked: Breakpoint, build: BuildHeld | undefined): BreakpointShown {
  const { module, line, on } = asked;
  const next = [...(linesIn(build, module)?.keys() ?? [])]
    .filter((each) => each >= line)
    .reduce((least, each) => Math.min(least, each), Number.POSITIVE_INFINITY);
  return Number.isFinite(next)
    ? { module, line: next, on, stands: true }
    : { module, line, on, stands: false };
}

const byPlace = (one: Breakpoint, other: Breakpoint): number =>
  one.module === other.module
    ? one.line - other.line
    : Number(one.module > other.module) - Number(one.module < other.module);

/** `breakpoints` in their files' order, one a line: the last given of two that came to one. */
const inOrder = (breakpoints: readonly BreakpointShown[]): readonly BreakpointShown[] =>
  [...new Map(breakpoints.map((each) => [`${each.module}:${each.line}`, each])).values()].sort(
    byPlace,
  );

/** Where a line of the text `from` gives of its module is in `to`, each file's two compared once. */
function lineFrom(from: (module: string) => string | undefined, to: BuildHeld | undefined) {
  const moved = new Map<string, (line: number) => number>();
  return ({ module, line }: Pick<Breakpoint, 'module' | 'line'>): number => {
    const [before, after] = [from(module), textIn(to, module)];
    if (before === undefined || after === undefined) {
      return line;
    }
    const its = moved.get(module) ?? linesMoved(before, after);
    moved.set(module, its);
    return its(line);
  };
}

export class Breakpoints {
  #held: EventOf<'breakpoints'> = { kind: 'breakpoints', at: [], on: true };
  #newest: BuildHeld | undefined;
  /** The texts lines were given of before a build had their file, by module. */
  readonly #given = new Map<string, string>();
  readonly #hits = new WeakMap<RunKept, Hits>();
  /** What the build asked of last stops at, until a line or a build changes. */
  #stops: { readonly build: BuildHeld; readonly stopsAt: StopsAt } | undefined;

  /** Lines given next are of `texts`, by module: kept of a file no build has, the first given. */
  given(texts: Readonly<Record<string, string>> = {}): void {
    for (const [module, text] of Object.entries(texts)) {
      if (this.built(module) === undefined) {
        this.#given.set(module, text);
      }
    }
  }

  /** The run stops at `at` alone, or at none where `on` is false. */
  set(at: readonly Breakpoint[], on: boolean): void {
    const each = at.map((asked) => placed(asked, this.#newest));
    this.#held = { kind: 'breakpoints', at: inOrder(each), on };
    this.#stops = undefined;
  }

  /** Changes the one on a line, as a press in its margin or on its switch asks (`Commands`). */
  change({ module, line, change }: Omit<CommandOf<'breakpoint'>, 'kind'>): void {
    const { at, on } = this.#held;
    const isThere = (each: Breakpoint) => each.module === module && each.line === line;
    if (change === 'switch') {
      this.set(
        at.map((each) => (isThere(each) ? { ...each, on: !each.on } : each)),
        on,
      );
    } else if (at.some(isThere)) {
      this.set(
        at.filter((each) => !isThere(each)),
        on,
      );
    } else {
      this.set([...at, { module, line, on: true }], true);
    }
  }

  /** `newest` is the newest build that can run: each line goes where it went. */
  follow(newest: BuildHeld | undefined): void {
    if (newest === this.#newest) {
      return;
    }
    // Read off the text held until now, before the newest replaces it.
    const lineNow = lineFrom((module) => this.built(module)?.text, newest);
    const at = this.#held.at.map((each) => ({ ...each, line: lineNow(each) }));
    this.#newest = newest;
    this.set(at, this.#held.on);
    this.#given.clear();
  }

  /** The text of the file `module` is, which its lines here are of; none known before one is given. */
  built(module: string): { readonly text: string } | undefined {
    const text = textIn(this.#newest, module) ?? this.#given.get(module);
    return text === undefined ? undefined : { text };
  }

  get shown(): EventOf<'breakpoints'> {
    return this.#held;
  }

  /** Those the run `kept` keeps came to, of the build `running` gives: one reading for the run's life. */
  cameToIn(kept: RunKept, running: () => BuildHeld | undefined): Hits {
    return memo(this.#hits, kept, () => new Hits(kept, () => this.#of(running())));
  }

  /** What `build` stops at; none where it stops at nothing. */
  #of(build: BuildHeld | undefined): StopsAt | undefined {
    const { at, on: isAnyOn } = this.#held;
    const set = at.filter(({ on, stands }) => isAnyOn && on && stands);
    if (build === undefined || set.length === 0) {
      return undefined;
    }
    if (this.#stops?.build !== build) {
      /** The column stopped at of each line, by its module. */
      const columns = new Map<string, number | undefined>();
      const lineThen = lineFrom((module) => this.built(module)?.text, build);
      for (const each of set) {
        const { module, line } = placed({ ...each, line: lineThen(each) }, build);
        columns.set(`${module}:${line}`, linesIn(build, module)?.get(line));
      }
      const libraries = new Set(
        build.project?.files.filter(({ whose }) => whose === 'library').map(({ module }) => module),
      );
      this.#stops = {
        build,
        stopsAt: {
          line: ({ module, line, column }) => columns.get(`${module}:${line}`) === column,
          authors: set.some(({ module }) => !libraries.has(module)),
          libraries: set.some(({ module }) => libraries.has(module)),
        },
      };
    }
    return this.#stops.stopsAt;
  }
}

/** What a page asks of `breakpoints`, each change told through `tell`. */
export const breakpointCommands = (
  breakpoints: Breakpoints,
  tell: (event: EventOf<'breakpoints'>) => void,
) => ({
  breakpoint: (asked: CommandOf<'breakpoint'>) => {
    breakpoints.given(asked.texts);
    breakpoints.change(asked);
    tell(breakpoints.shown);
    return done(undefined);
  },
  breakpoints: ({ on, at = breakpoints.shown.at, texts }: CommandOf<'breakpoints'>) => {
    breakpoints.given(texts);
    breakpoints.set(at, on);
    tell(breakpoints.shown);
    return done(undefined);
  },
  built: ({ module }: CommandOf<'built'>) =>
    heldOr(breakpoints.built(module), 'No build has such a file, and no line of it was given.'),
});
