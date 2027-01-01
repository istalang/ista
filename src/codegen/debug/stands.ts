/**
 * Where a step of a record stands in its function's text (docs/arch/codegen.md, "Recording"): the
 * part of a recording build's debug information a debugger marks, kept for the entries told
 * statement by statement alone.
 *
 * - **A statement or a call its author wrote** is what a step stands on: no operator, conversion
 *   or iteration, whose calls the record tells nobody about (definition/instructions/calls.ts
 *   `written`).
 * - **A call stands on its own words:** from the name of the method it calls, where it calls one
 *   on what another expression gives, to its end, its trailing lambda's with it. So a chain's calls are stood
 *   on one after another, and a call's block is seen to be the call's.
 * - **A statement whose first act is a call its author wrote stands on that call,** which then has
 *   no stand of its own: standing at the statement and at the call would be one place stepped
 *   twice. Read off the code as written: the first such call the statement runs into with no
 *   branch, no wait and no other statement before it. Deciding it from the record as it is told
 *   was rejected: a stand would move once the call after it is told.
 * - **A call whose value is what the next call calls is no stand:** `try { … }` of
 *   `try { … } catch fn(e): …`, `f(x)` of `f(x)(y)`. The call of its value stands for both, on
 *   all their words: one construct to a reader, stepped once. Lowering says which call continues
 *   another (`continuesCall`): guessing it from spans that begin alike took a call of a field
 *   (`made(1).run(2)`) for one.
 * - **Any other statement stands on its first line alone:** the body of an `if` or a loop is
 *   other statements'.
 */

import { endsBlock, type Instruction } from '../../definition/instructions/instruction.ts';
import type { CodeFunction } from '../../definition/tables/functions.ts';
import { lastIndexAtMost } from '../../foundation/structures/collections/sorted.ts';

/** The instruction a step stands at, and the offsets [start, end) of its module it stands on. */
export type Stand = readonly [at: number, start: number, end: number];

type WrittenCall = Extract<Instruction, { readonly kind: 'call' }> & { readonly written: true };

const isWrittenCall = (instruction: Instruction | undefined): instruction is WrittenCall =>
  instruction?.kind === 'call' && instruction.written === true;

/** The call the statement at `at` of `entry` stands on (the banner); none where it has none. */
function firstCallOf({ instructions }: CodeFunction, at: number): number | undefined {
  for (let next = at + 1; next < instructions.length; next += 1) {
    const instruction = instructions[next];
    if (isWrittenCall(instruction)) {
      return next;
    }
    if (
      instruction === undefined ||
      instruction.kind === 'statement' ||
      instruction.kind === 'park' ||
      endsBlock(instruction)
    ) {
      return undefined;
    }
  }
  return undefined;
}

/**
 * By each written call of `entry` another continues (`continuesCall`), the call continuing it:
 * the written call before it whose span begins where its own does.
 */
function continuations({ instructions, spans }: CodeFunction): ReadonlyMap<number, number> {
  const continuedBy = new Map<number, number>();
  /** By where a span begins, the last written call of it so far. */
  const lastFrom = new Map<number, number>();
  for (const [at, instruction] of instructions.entries()) {
    const start = spans[at]?.start;
    if (isWrittenCall(instruction) && start !== undefined) {
      const continued = instruction.continuesCall ? lastFrom.get(start) : undefined;
      if (continued !== undefined) {
        continuedBy.set(continued, at);
      }
      lastFrom.set(start, at);
    }
  }
  return continuedBy;
}

/** Each stand of `entry`, by its instruction; `lineStarts` are its module's. */
export function standsOf(entry: CodeFunction, lineStarts: readonly number[]): Stand[] {
  const { instructions, spans } = entry;
  const called = (at: number): [start: number, end: number] => {
    const call = instructions[at];
    const { start, end } = spans[at] ?? entry.span;
    return [start + ((isWrittenCall(call) ? call.wordsFrom : undefined) ?? 0), end];
  };
  /** Where the line of `offset` ends: before the line break the next one starts after. */
  const lineEnd = (offset: number) => {
    const next = lineStarts[lastIndexAtMost(lineStarts, (start) => start, offset) + 1];
    return next === undefined ? Number.POSITIVE_INFINITY : next - 1;
  };
  const continuedBy = continuations(entry);
  /** The call standing for the written call at `at`: the last of those continuing it in turn. */
  const standingFor = (at: number): number => {
    let standing = at;
    for (let by = continuedBy.get(at); by !== undefined; by = continuedBy.get(by)) {
      standing = by;
    }
    return standing;
  };
  /** By statement: the call it stands on. */
  const first = new Map<number, number>();
  /** The calls that are no stand of their own: a statement's, or one another stands for. */
  const stoodFor = new Set<number>(continuedBy.keys());
  for (const [at, instruction] of instructions.entries()) {
    const call = instruction.kind === 'statement' ? firstCallOf(entry, at) : undefined;
    if (call !== undefined) {
      const standing = standingFor(call);
      first.set(at, standing);
      stoodFor.add(standing);
    }
  }
  return instructions.flatMap((instruction, at): Stand[] => {
    if (instruction.kind === 'statement') {
      const call = first.get(at);
      if (call !== undefined) {
        return [[at, ...called(call)]];
      }
      const { start, end } = spans[at] ?? entry.span;
      return [[at, start, Math.min(end, lineEnd(start))]];
    }
    return isWrittenCall(instruction) && !stoodFor.has(at) ? [[at, ...called(at)]] : [];
  });
}
