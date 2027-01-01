/**
 * The lines a person has the run stop at (docs/arch/playground.md, Breakpoints), kept for the
 * session's life: a clean start, a stop and a new build leave them.
 *
 * - **A line is of the text of the build in use,** the one a run runs in (builds.ts). As another
 *   is taken each goes where its line went (build/lines-moved.ts), so an editor open anywhere, the
 *   page's or the person's own, moves them alike.
 * - **It is a line some stand begins on** (../../history/steps/stands.ts), a statement or the
 *   words of one, as a call written on a line under its statement's (the lead's ruling, for the
 *   human); the next that is where it was set on another. Where none follows it stands on
 *   nothing, kept: the code may yet have one there.
 * - **Before a build has the file, it is of the text it was given with** (`given`): a page restoring
 *   what it kept, of code that may hold an error, has the only text there is.
 * - Kept by line, not by stand: a person sets a line, and its first stand is the one stopped
 *   at, once (`standLinesOf`), by where it begins or by where its words do: a statement's line
 *   and its first call's, both set, are one stop. A call whose words begin where a statement
 *   does is no stop of its own: a bare call (`xs.push(f())`) is one stop, its statement's.
 */

import { isOfLibrary } from '../../../foundation/language/names/code-owner.ts';
import { memo } from '../../../foundation/structures/memo/index.ts';
import type { Site } from '../../../runtime/observer/sites.ts';
import { linesMoved } from '../../build/lines-moved.ts';
import type { RecordNames } from '../../build/record-names.ts';
import { type Breakpoint, breakpointKey, type CommandOf } from '../../protocol/page-commands.ts';
import type { EventOf } from '../../protocol/page-events.ts';
import type { BuildHeld } from '../builds.ts';
import { done, heldOr } from '../commands/command-answers.ts';
import { standSite, statementSite } from '../record/named.ts';
import type { RunKept } from '../run/run-kept.ts';
import { Hits, type StopsAt } from './hits.ts';

type BreakpointShown = EventOf<'breakpoints'>['at'][number];

/** What begins on the lines of a module: by line, the column of its first stand, and where its statements begin. */
interface StandLines {
  readonly firsts: Map<number, number>;
  readonly statements: Set<string>;
}

const standLines = new WeakMap<RecordNames, ReadonlyMap<string, StandLines>>();

const pointKey = ({ line, column }: Pick<Site, 'line' | 'column'>): string => `${line}:${column}`;

/**
 * The lines a stand begins on, by module, each with the column of its first: where a statement
 * begins, and where the words of a stand do, a statement's or a call's under it. What a debugger
 * stops at of a line, whatever else begins there too.
 */
const standLinesOf = (names: RecordNames): ReadonlyMap<string, StandLines> =>
  memo(standLines, names, () => {
    const lines = new Map<string, StandLines>();
    const begins = (site: Site | undefined, isStatement: boolean) => {
      if (site !== undefined) {
        const { module, line, column } = site;
        const its = lines.get(module) ?? { firsts: new Map(), statements: new Set() };
        its.firsts.set(line, Math.min(column, its.firsts.get(line) ?? column));
        if (isStatement) {
          its.statements.add(pointKey(site));
        }
        lines.set(module, its);
      }
    };
    for (const [index, statements] of names.statements.entries()) {
      for (const at of statements) {
        begins(statementSite(names, index, at), true);
      }
    }
    for (const [index, { stands = [] }] of names.sources.functions.entries()) {
      for (const [at] of stands) {
        begins(standSite(names, index, at), false);
      }
    }
    return lines;
  });

const linesIn = (build: BuildHeld | undefined, module: string) =>
  build === undefined ? undefined : standLinesOf(build.record).get(module);

const textIn = (build: BuildHeld | undefined, module: string): string | undefined =>
  build?.project?.files.find((file) => file.module === module)?.text;

/** `asked` on the first line from its own that a statement of `build` begins on. */
function placed(asked: Breakpoint, build: BuildHeld | undefined): BreakpointShown {
  const { module, line, on } = asked;
  const next = [...(linesIn(build, module)?.firsts.keys() ?? [])]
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
  [...new Map(breakpoints.map((each) => [breakpointKey(each), each])).values()].sort(byPlace);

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
  /** The build in use, whose text the lines are of. */
  #inUse: BuildHeld | undefined;
  /** The texts lines were given of before a build had their file, by module. */
  readonly #given = new Map<string, string>();
  readonly #hits = new WeakMap<RunKept, Hits>();
  /** What the build stops at, until a line or the build changes. */
  #stops: StopsAt | undefined;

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
    const each = at.map((asked) => placed(asked, this.#inUse));
    this.#held = { kind: 'breakpoints', at: inOrder(each), on };
    this.#stops = undefined;
  }

  /** Changes the one on a line, as a press in its margin or on its switch asks (`Commands`). */
  change({ module, line, change }: Omit<CommandOf<'breakpoint'>, 'kind'>): void {
    const { at, on } = this.#held;
    const key = breakpointKey({ module, line });
    const isThere = (each: Breakpoint) => breakpointKey(each) === key;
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

  /** `taken` is the build in use now: each line goes where it went. */
  follow(taken: BuildHeld | undefined): void {
    if (taken === this.#inUse) {
      return;
    }
    // Read off the text held until now, before the build taken replaces it.
    const lineNow = lineFrom((module) => this.built(module)?.text, taken);
    const at = this.#held.at.map((each) => ({ ...each, line: lineNow(each) }));
    this.#inUse = taken;
    this.set(at, this.#held.on);
    this.#given.clear();
  }

  /** The text of the file `module` is, which its lines here are of; none known before one is given. */
  built(module: string): { readonly text: string } | undefined {
    const text = textIn(this.#inUse, module) ?? this.#given.get(module);
    return text === undefined ? undefined : { text };
  }

  get shown(): EventOf<'breakpoints'> {
    return this.#held;
  }

  /** Those the run `kept` keeps came to: one reading for the run's life. */
  cameToIn(kept: RunKept): Hits {
    return memo(this.#hits, kept, () => new Hits(kept, () => this.#stopsAt()));
  }

  /** What the build in use stops at; none where it stops at nothing. */
  #stopsAt(): StopsAt | undefined {
    const build = this.#inUse;
    const { at, on: isAnyOn } = this.#held;
    const set = at.filter(({ on, stands }) => isAnyOn && on && stands);
    if (build === undefined || set.length === 0) {
      return undefined;
    }
    if (this.#stops === undefined) {
      /** The column stopped at of each line, by its module. */
      const columns = new Map(
        set.map((each) => [
          breakpointKey(each),
          linesIn(build, each.module)?.firsts.get(each.line),
        ]),
      );
      const isAt = (point: Pick<Site, 'line' | 'column'>, module: string) =>
        columns.get(breakpointKey({ module, line: point.line })) === point.column;
      const isStatementAt = (point: Pick<Site, 'line' | 'column'>, module: string) =>
        linesIn(build, module)?.statements.has(pointKey(point)) === true;
      this.#stops = {
        // A call whose words begin where a statement does (a bare call, `xs.push(f())`) is no
        // stop of its own: the statement, that line's first stand, stopped there.
        stand: ({ site: { module, words, ...begun }, isCall }) =>
          isCall
            ? words !== undefined && isAt(words.from, module) && !isStatementAt(words.from, module)
            : isAt(begun, module) || (words !== undefined && isAt(words.from, module)),
        authors: set.some(({ module }) => !isOfLibrary(module)),
        libraries: set.some(({ module }) => isOfLibrary(module)),
      };
    }
    return this.#stops;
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
