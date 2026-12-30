/**
 * The marks on a source file's lines (docs/work/playground/design.md §2.4): where what is
 * selected waits, the line a link went to, a build's errors, and, in a replay, the step it
 * stands on with the lines of its stretch already run.
 */

import type { RecordedStep, Viewed } from '@istalang/ista/playground';
import { scopeOf } from '../../kit/session/scope.ts';
import type { LineMark } from '../../kit/source/source-view.tsx';
import { type AwaitedWords, recordedWords } from '../../kit/words/recorded.ts';
import { ranTree } from '../../view/ran.ts';

export interface Marks {
  readonly marked: ReadonlyMap<number, LineMark>;
  readonly values: ReadonlyMap<number, readonly string[]>;
  /** The mark of every line `marked` leaves out; none while the program is looked at as it stands. */
  readonly rest?: LineMark;
}

/** The marks of the module `module` while the program is looked at as it stands. */
export function standingMarks(viewed: Viewed, module: string): Marks {
  const marked = new Map<number, LineMark>();
  const scope = scopeOf(viewed);
  for (const { ran, standing } of ranTree(viewed)) {
    for (const { site } of scope(ran) ? standing.waits : []) {
      if (site?.module === module) {
        marked.set(site.line, 'at');
      }
    }
  }
  if (viewed.source?.module === module) {
    marked.set(viewed.source.line, 'at');
  }
  for (const { at, severity } of viewed.build?.diagnostics ?? []) {
    if (at?.module === module && severity === 'error') {
      marked.set(at.line, 'fail');
    }
  }
  return { marked, values: new Map() };
}

/**
 * The marks of the module `module` in a replay standing on the last of `steps`: that statement's
 * line, the lines the steps before it ran with what each changed, and every other line dimmed.
 */
export function replayMarks(
  steps: readonly RecordedStep[],
  module: string,
  awaited: AwaitedWords,
): Marks {
  const marked = new Map<number, LineMark>();
  const values = new Map<number, readonly string[]>();
  const statements = steps.flatMap((step) =>
    step.kind === 'statement' && step.site?.module === module
      ? [{ line: step.site.line, changed: step.changed }]
      : [],
  );
  for (const [at, { line, changed }] of statements.entries()) {
    marked.set(line, at === statements.length - 1 ? 'replay' : 'ran');
    values.set(
      line,
      changed.map(({ name, value }) => `${name} = ${recordedWords(value, awaited)}`),
    );
  }
  return { marked, values, rest: 'dim' };
}
