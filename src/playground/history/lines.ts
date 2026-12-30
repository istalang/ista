/**
 * The lines of a stream's record a place stands on (docs/arch/playground.md, The record), read
 * once for the session's steps (stepping.ts) and the page that shows them.
 *
 * - **A line somebody wrote,** the person's or a library's, is all a place stands on: every call
 *   is a step passed over.
 * - **A moment stands on the line its site names,** the one that really ran. A stream stops some
 *   steps after it, what it called recorded after it (`main` returning from the line that called
 *   a library).
 * - **Where a call ended, the line that made it is stood on,** the call out of the way: a step
 *   out of a function lands there.
 */

import type { CodeOwner } from '../../foundation/language/names/code-owner.ts';
import type { Site } from '../../runtime/instance-state.ts';

/** A step of a record, as far as where it stands goes: a `RecordedStep` is one, its values left out. */
export type StepOutline = { readonly step: number; readonly frame: number } & (
  | { readonly kind: 'call'; readonly parent: number | undefined; readonly whose: CodeOwner }
  | { readonly kind: 'statement'; readonly site: Site | undefined }
  | { readonly kind: 'return' | 'unwound' }
);

/** A statement with the line it stands on, a library's saying so (`site.library`). */
export type LineOf<Step extends StepOutline> = Extract<Step, { readonly kind: 'statement' }> & {
  readonly site: Site;
};

/** The statements among `steps`, each with its line. */
export function linesOf<Step extends StepOutline>(steps: readonly Step[]): readonly LineOf<Step>[] {
  return steps.filter(
    (step): step is LineOf<Step> => step.kind === 'statement' && step.site !== undefined,
  );
}

export const isSameLine = (one: Site, other: Site | undefined): boolean =>
  one.module === other?.module && one.line === other.line;

/** Of `lines`, those a stream ran up to where it stopped, the one it stopped on: the one at `site`. */
export const lineStoppedOn = <Line extends { readonly site: Site }>(
  lines: readonly Line[],
  site: Site | undefined,
): Line | undefined =>
  site === undefined ? lines.at(-1) : lines.findLast((line) => isSameLine(line.site, site));

/**
 * The line stood on at the last of `steps`, a step of its own and no moment: that statement's; or,
 * where a call ended, the last its nearest caller with a line had begun.
 */
export function lineStoodOn<Step extends StepOutline>(
  steps: readonly Step[],
): LineOf<Step> | undefined {
  const last = steps.at(-1);
  const lines = linesOf(steps);
  if (last === undefined || last.kind === 'statement' || last.kind === 'call') {
    return lines.at(-1);
  }
  const parents = new Map(
    steps.flatMap((step) => (step.kind === 'call' ? [[step.frame, step.parent]] : [])),
  );
  // One that ended before is no caller to stand in (stepping.ts).
  const ended = new Set(
    steps.flatMap(({ kind, frame }) => (kind === 'return' || kind === 'unwound' ? [frame] : [])),
  );
  for (let at = parents.get(last.frame); at !== undefined; at = parents.get(at)) {
    const caller = at;
    const line = lines.findLast(({ frame }) => frame === caller);
    if (line !== undefined && !ended.has(caller)) {
      return line;
    }
  }
  return undefined;
}
