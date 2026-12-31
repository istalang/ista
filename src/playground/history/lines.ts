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
 * - **Which lines a step may stand on is asked of the paths shown** (protocol/seen/paths-shown.ts),
 *   or of nothing where every line is one: stood in code not shown, a step goes on through it.
 */

import type { Site } from '../../runtime/observer/sites.ts';
import { isPathShown, type PathsShown } from '../protocol/seen/paths-shown.ts';
import { callsIn } from './calls-told.ts';

/** A step of a record, as far as where it stands goes: a `RecordedStep` is one, its values left out. */
export type StepOutline = { readonly step: number; readonly frame: number } & (
  | { readonly kind: 'call'; readonly parent: number | undefined; readonly function: string }
  | { readonly kind: 'statement'; readonly site: Site | undefined }
  | { readonly kind: 'return' | 'unwound' }
);

/** A statement with the line it stands on. */
export type LineOf<Step extends StepOutline> = Extract<Step, { readonly kind: 'statement' }> & {
  readonly site: Site;
};

/** The statements among `steps`, each with its line. */
export function linesOf<Step extends StepOutline>(steps: readonly Step[]): readonly LineOf<Step>[] {
  return steps.filter(
    (step): step is LineOf<Step> => step.kind === 'statement' && step.site !== undefined,
  );
}

/** The lines a step may stand on, of those `steps` began: those of the paths `paths` shows. */
export const linesStood = (
  steps: readonly StepOutline[],
  paths: PathsShown,
): readonly LineOf<StepOutline>[] =>
  linesOf(steps).filter(({ site }) => isPathShown(paths, site.module));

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
  const calls = callsIn(steps);
  // One that ended before waits for nothing, so its line is none to stand on (stepping.ts).
  const waiting = [...calls.callersOf(last.frame)].filter(
    (frame) => calls.endOf(frame) === Number.POSITIVE_INFINITY,
  );
  const stood = waiting.find((caller) => lines.some(({ frame }) => frame === caller));
  return lines.findLast(({ frame }) => frame === stood);
}
