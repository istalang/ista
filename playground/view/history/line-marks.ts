/**
 * The marks on the code's lines (docs/arch/playground.md, The record), read once for every place
 * code is shown: the page's editor, the files read only, the lines around where the debugger
 * stands.
 *
 * - **As the program stands:** where what is selected awaits, where it failed, the line a link
 *   went to, a build's errors.
 * - **Looking at what already ran:** the line stood on, the lines its stream ran before it with
 *   what each changed (./code-looked.ts says why the whole stream's), and every other line dimmed.
 * - **By module, all at once:** whoever shows a file reads its own (`marksIn`), so a file shown
 *   beside the one stood in is dimmed or marked by the same reading.
 */

import { type RecordedStep, type Site, streamOf, type Viewed } from '@istalang/ista/playground';
import { scopeOf } from '../../kit/session/scope.ts';
import type { LineMark } from '../../kit/source/line-mark.ts';
import { type FutureWords, recordedWords } from '../../kit/words/recorded.ts';
import { ranTree } from '../ran.ts';
import { linesOf } from './steps-read.ts';

/** The marks of one file's lines. */
export interface Marks {
  readonly marked: ReadonlyMap<number, LineMark>;
  readonly values: ReadonlyMap<number, readonly string[]>;
  /** The mark of every line `marked` leaves out; none while the program is looked at as it stands. */
  readonly rest?: LineMark;
}

/** The marks of every module's lines. */
export interface CodeMarks {
  readonly byModule: ReadonlyMap<string, Omit<Marks, 'rest'>>;
  readonly rest?: LineMark;
}

/** The marks `code` has for the lines of `module`. */
export function marksIn({ byModule, rest }: CodeMarks, module: string): Marks {
  const { marked = new Map(), values = new Map() } = byModule.get(module) ?? {};
  return { marked, values, ...(rest === undefined ? {} : { rest }) };
}

/** Marks being gathered, a module at a time. */
function gathering() {
  const byModule = new Map<
    string,
    { readonly marked: Map<number, LineMark>; readonly values: Map<number, readonly string[]> }
  >();
  return {
    byModule,
    of: (module: string) => {
      const held = byModule.get(module) ?? { marked: new Map(), values: new Map() };
      byModule.set(module, held);
      return held;
    },
  };
}

type Gathering = ReturnType<typeof gathering>;

/** Where what is in scope awaits, and where what of it failed did. */
function markStanding(viewed: Viewed, { of }: Gathering) {
  const scope = scopeOf(viewed);
  const inScope = ranTree(viewed).filter(({ ran }) => scope(ran));
  for (const { site } of inScope.flatMap(({ standing }) => standing.waits)) {
    if (site !== undefined) {
      of(site.module).marked.set(site.line, 'at');
    }
  }
  const failed = new Set(
    inScope.filter(({ standing }) => standing.state === 'failed').map(({ ran }) => streamOf(ran)),
  );
  for (const { what, site, stream } of viewed.moments.filter((moment) => moment !== undefined)) {
    if (what.kind === 'failed' && site !== undefined && failed.has(stream)) {
      of(site.module).marked.set(site.line, 'fail');
    }
  }
}

/** The marks while the program is looked at as it stands. */
export function standingMarks(viewed: Viewed): CodeMarks {
  const gathered = gathering();
  const { byModule, of } = gathered;
  markStanding(viewed, gathered);
  if (viewed.source !== undefined) {
    of(viewed.source.module).marked.set(viewed.source.line, 'at');
  }
  for (const { at, severity } of viewed.build?.diagnostics ?? []) {
    if (at !== undefined && severity === 'error') {
      of(at.module).marked.set(at.line, 'error');
    }
  }
  return { byModule };
}

/**
 * The statements among `steps` that were over by the last of them: each one its frame went on
 * from, to its next statement or its end. The record tells what a statement changed whole, with
 * the statement, also what it wrote many steps later (`const id = await …`, once answered): only
 * a statement that is over changed all of it by then.
 */
function statementsOver(steps: readonly RecordedStep[]): ReadonlySet<number> {
  const over = new Set<number>();
  const open = new Map<number, number>();
  for (const { step, frame, kind } of steps) {
    const before = open.get(frame);
    if (before !== undefined && kind !== 'call') {
      over.add(before);
      open.delete(frame);
    }
    if (kind === 'statement') {
      open.set(frame, step);
    }
  }
  return over;
}

/**
 * The marks looking at the line `stood`, `steps` those of its stream by then: that line, the
 * others they ran with what each had changed by then, and every other line dimmed.
 */
export function lookedMarks(
  steps: readonly RecordedStep[],
  stood: Site | undefined,
  futures: FutureWords,
): CodeMarks {
  const { byModule, of } = gathering();
  const over = statementsOver(steps);
  for (const { step, site, changed } of linesOf(steps)) {
    const lines = of(site.module);
    lines.marked.set(site.line, 'ran');
    lines.values.set(
      site.line,
      over.has(step)
        ? changed.map(({ name, value }) => `${name} = ${recordedWords(value, futures)}`)
        : [],
    );
  }
  if (stood !== undefined) {
    of(stood.module).marked.set(stood.line, 'replay');
  }
  return { byModule, rest: 'dim' };
}
