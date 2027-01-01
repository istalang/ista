/**
 * The marks on the code's lines (docs/arch/playground.md, The record), the page's editor's and a
 * source's shown read only (the kit's) alike.
 *
 * - **As the program stands:** where what is selected awaits, the line stood on, where it failed,
 *   a build's errors.
 * - **The line a link went to has a mark of its own,** whatever else it is, for as long as the
 *   view holds it (`Viewed.source`): it says where the person looks, not where the program is.
 * - **Looking at what already ran:** the line stood on, the lines its stream ran before it with
 *   what each changed (code-looked.ts says why the whole stream's), and every
 *   other line dimmed.
 * - **The words stood on are marked over their line's mark** (`words`): the statement, or the one
 *   call of it a step stands on, every line of its block with it. A line whose step says no
 *   words has its line's mark alone.
 * - **By module, all at once:** whoever shows a file reads its own (`marksIn`), so a file shown
 *   beside the one stood in is dimmed or marked by the same reading.
 */

import {
  type RecordedStep,
  ranOfStanding,
  type Site,
  type SiteWords,
  type SourceLine,
  scopeOf,
  statementsOf,
  streamOf,
  type Viewed,
} from '@istalang/ista/playground';
import type { LineMark, WordsMark } from '../../kit/source/line-mark.ts';
import { type FutureWords, recordedWords } from '../../kit/words/recorded.ts';
import { ranTree } from '../../view/ran.ts';

/** The words stood on, and the mark they are stood on by. */
interface WordsStood {
  readonly words: SiteWords;
  readonly mark: WordsMark;
}

/** The line `stood` is marked on: where the words it stands on begin, its own where it says none. */
const lineOf = (stood: Site): number => stood.words?.from.line ?? stood.line;

/** The words `stood` stands on, in their module, marked as `mark`; none where it says none. */
const wordsStood = (
  stood: Site | undefined,
  mark: WordsMark,
): Pick<CodeMarks, 'words'> | undefined =>
  stood?.words && { words: { module: stood.module, words: stood.words, mark } };

/** The marks of one file's lines. */
export interface Marks {
  readonly marked: ReadonlyMap<number, LineMark>;
  readonly values: ReadonlyMap<number, readonly string[]>;
  /** The mark of every line `marked` leaves out; none while the program is looked at as it stands. */
  readonly rest?: LineMark;
  /** The words stood on, where they are this file's. */
  readonly words?: WordsStood;
}

/** The marks of every module's lines. */
export interface CodeMarks {
  readonly byModule: ReadonlyMap<string, Pick<Marks, 'marked' | 'values'>>;
  readonly rest?: LineMark;
  readonly words?: WordsStood & { readonly module: string };
}

/**
 * As much of a value as is written beside its line; the debugger's Variables say it whole. No
 * more than Monaco draws in one piece: it cuts a longer one in two boxes, inside a word.
 */
const longest = 48;
const shortened = (words: string): string =>
  words.length <= longest ? words : `${words.slice(0, longest - 1).trimEnd()}…`;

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

/** What the marks of a program as it stands are read off: named, so whoever keeps them knows what they go stale by. */
type Standing = Pick<
  Viewed,
  'starts' | 'contexts' | 'jobs' | 'moments' | 'selection' | 'build' | 'source'
>;

/** Where what is in scope awaits, and where what of it failed did. */
function markStanding(viewed: Standing, { of }: Gathering) {
  const scope = scopeOf(viewed);
  // A context's jobs stand with it: where one awaits is a line of its context's work.
  const all = [
    ...ranTree(viewed),
    ...[...viewed.jobs.values()].map((job) => ({ ran: ranOfStanding(job), standing: job })),
  ];
  const inScope = all.filter(({ ran }) => scope(ran));
  for (const { site } of inScope.flatMap(({ standing }) => standing.waits)) {
    if (site !== undefined) {
      of(site.module).marked.set(site.line, 'at');
    }
  }
  const failed = new Set(
    inScope.filter(({ standing }) => standing.state === 'failed').map(({ ran }) => streamOf(ran)),
  );
  for (const { what, site, stream } of viewed.moments) {
    if (what.kind === 'failed' && site !== undefined && failed.has(stream)) {
      of(site.module).marked.set(site.line, 'fail');
    }
  }
}

/** `marks` with the line `link` went to marked, where the run says nothing of it. */
export function withLink(marks: CodeMarks, link: SourceLine | undefined): CodeMarks {
  if (link === undefined) {
    return marks;
  }
  const { marked = new Map(), values = new Map() } = marks.byModule.get(link.module) ?? {};
  const said = marked.get(link.line);
  if (said !== undefined && said !== 'ran') {
    return marks;
  }
  const its = { marked: new Map([...marked, [link.line, 'link' as const]]), values };
  return { ...marks, byModule: new Map([...marks.byModule, [link.module, its]]) };
}

/** The marks while the program is looked at as it stands, on the line `stood`. */
export function standingMarks(viewed: Standing, stood: Site | undefined): CodeMarks {
  const gathered = gathering();
  const { byModule, of } = gathered;
  if (stood !== undefined) {
    of(stood.module).marked.set(lineOf(stood), 'at');
  }
  markStanding(viewed, gathered);
  for (const { at, severity } of viewed.build?.diagnostics ?? []) {
    if (at !== undefined && severity === 'error') {
      of(at.module).marked.set(at.line, 'error');
    }
  }
  return withLink({ byModule, ...wordsStood(stood, 'at') }, viewed.source);
}

/**
 * What each statement among `steps` wrote by the step `by`, as it last ran, by the line it is
 * written on and in the order written there. By statement, never by line: a line holds several
 * (`let a = 1; let b = 2`, a statement and the block it hands on), and the last to begin would
 * hide what the others wrote. A statement is read with all it wrote, also what it wrote many
 * steps later (`const id = await …`, once answered), and says the step that ended it (`over`):
 * only one over by `by` had written it all by then.
 */
function valuesWritten(
  steps: readonly RecordedStep[],
  by: number,
  futures: FutureWords,
): ReadonlyMap<string, ReadonlyMap<number, readonly string[]>> {
  /** By module, then by where a statement is written: what it last wrote. */
  const last = new Map<string, Map<string, { readonly site: Site; readonly words: string[] }>>();
  for (const { site, changed, over } of statementsOf(steps)) {
    const ofModule = last.get(site.module) ?? new Map();
    last.set(site.module, ofModule);
    ofModule.set(`${site.line}:${site.column}`, {
      site,
      words:
        over !== undefined && over <= by
          ? changed.map(({ name, value }) =>
              shortened(`${name} = ${recordedWords(value, futures)}`),
            )
          : [],
    });
  }
  return new Map(
    [...last].map(([module, statements]) => {
      const inOrder = [...statements.values()].sort(
        (one, other) => one.site.column - other.site.column,
      );
      const byLine = Map.groupBy(inOrder, ({ site }) => site.line);
      return [
        module,
        new Map([...byLine].map(([line, its]) => [line, its.flatMap(({ words }) => words)])),
      ];
    }),
  );
}

/**
 * The marks looking at the line `stood`, `steps` those of its stream by then: that line, the
 * others they ran with what each of their statements had written by then (`valuesWritten`), and
 * every other line dimmed.
 */
export function lookedMarks(
  steps: readonly RecordedStep[],
  stood: Site | undefined,
  futures: FutureWords,
): CodeMarks {
  const { byModule, of } = gathering();
  for (const [module, values] of valuesWritten(steps, steps.at(-1)?.step ?? -1, futures)) {
    const lines = of(module);
    for (const [line, words] of values) {
      lines.marked.set(line, 'ran');
      lines.values.set(line, words);
    }
  }
  if (stood !== undefined) {
    of(stood.module).marked.set(lineOf(stood), 'replay');
  }
  return { byModule, rest: 'dim', ...wordsStood(stood, 'replay') };
}
