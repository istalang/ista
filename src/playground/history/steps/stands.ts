/**
 * What of a stream's record a place stands on (docs/arch/playground.md, The record), read once
 * for the session's steps (stepping.ts) and the page that shows them.
 *
 * - **A statement or a call its author wrote** is all a place stands on, the person's or a
 *   library's: any other call is a step passed over. A call is stood on in the frame whose code
 *   wrote it, about to be made; a statement whose first act is such a call stands on that call,
 *   which then is no stand of its own (codegen/debug/stands.ts, where a build says each).
 * - **Two stands are one place where they are of the same words,** start and end: the one rule of
 *   it (`isSameSpot`), which no line number stands in for, so a line's statements and the calls
 *   of one are each a place.
 * - **A moment stands on the stand its site is on,** the one that really ran (`isOnLinesOf`): a
 *   wait says where it is written, not which stand of the line it is in. A stream stops some steps
 *   after it, what it called recorded after it (`main` returning from the line that called a
 *   library).
 * - **Where a call ended, the stand that made it is stood on** (stood-on.ts).
 * - **Which stands a step may stand on is asked of the paths shown** (protocol/seen/paths-shown.ts),
 *   or of nothing where every one is: stood in code not shown, a step goes on through it.
 */

import { lastIndexAtMost } from '../../../foundation/structures/collections/sorted.ts';
import { memo } from '../../../foundation/structures/memo/index.ts';
import type { Site } from '../../../runtime/observer/sites.ts';
import { isPathShown, type PathsShown } from '../../protocol/seen/paths-shown.ts';
import { isOnLinesOf } from './spots.ts';

/** A step of a record, as far as where it stands goes: a `RecordedStep` is one, its values left out. */
export type StepOutline = { readonly step: number; readonly frame: number } & (
  | {
      readonly kind: 'call';
      readonly parent: number | undefined;
      readonly function: string;
      /** Where its caller's code wrote it, as a stand of its own; none for any other call. */
      readonly site?: Site | undefined;
    }
  | { readonly kind: 'statement'; readonly site: Site | undefined }
  | { readonly kind: 'return' | 'unwound' }
);

/** A statement with where it stands. */
export type StatementOf<Step extends StepOutline> = Extract<
  Step,
  { readonly kind: 'statement' }
> & { readonly site: Site };

/** The statements among `steps` that stand somewhere, each with all it is read with. */
export function statementsOf<Step extends StepOutline>(
  steps: readonly Step[],
): readonly StatementOf<Step>[] {
  return steps.filter(
    (step): step is StatementOf<Step> => step.kind === 'statement' && step.site !== undefined,
  );
}

/**
 * A step a place may stand on: the frame stood in, a call's caller's, the words stood on, and
 * whether it is a call under a statement, which begins where its statement does.
 */
export interface Stand {
  readonly step: number;
  readonly frame: number;
  readonly site: Site;
  readonly isCall: boolean;
}

/** By the steps, which never change: every step of a walk asks of the same tens of thousands. */
const standsRead = new WeakMap<readonly StepOutline[], readonly Stand[]>();

/** The stands among `steps`, in their order. */
export const standsOf = (steps: readonly StepOutline[]): readonly Stand[] =>
  memo(standsRead, steps, () =>
    steps.flatMap((each): Stand[] => {
      if (each.kind === 'statement' && each.site !== undefined) {
        return [{ step: each.step, frame: each.frame, site: each.site, isCall: false }];
      }
      return each.kind === 'call' && each.site !== undefined && each.parent !== undefined
        ? [{ step: each.step, frame: each.parent, site: each.site, isCall: true }]
        : [];
    }),
  );

/** The stands a step may stand on, of those among `steps`: those of the paths `paths` shows. */
export const standsShown = (steps: readonly StepOutline[], paths: PathsShown): readonly Stand[] =>
  standsOf(steps).filter(({ site }) => isPathShown(paths, site.module));

/** Of `stands`, those a stream ran up to where it stopped, the one it stopped on: the one `site` is on. */
export const standStoppedOn = (
  stands: readonly Stand[],
  site: Site | undefined,
): Stand | undefined =>
  site === undefined ? stands.at(-1) : stands.findLast((stand) => isOnLinesOf(stand.site, site));

/** A step's or a stand's number in its record, what either is found by (`lastIndexAtMost`). */
export const stepOf = ({ step }: { readonly step: number }): number => step;

/** The stands of `steps` begun by its step `upTo`, cut from the record's own (`standsOf`), which are read once. */
export function standsBy(steps: readonly StepOutline[], upTo: number): readonly Stand[] {
  const stands = standsOf(steps);
  return stands.slice(0, lastIndexAtMost(stands, stepOf, upTo) + 1);
}
