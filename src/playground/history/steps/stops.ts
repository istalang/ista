/**
 * The line a stream that stopped stands on, by the paths shown (docs/arch/playground.md,
 * Stepping): the one rule that a hidden path is never stood on where a stream stopped inside
 * one, which the places of a run (../places.ts), where a step ends (session/run/stepping/places-stepped.ts)
 * and the line a page shows (playground/frame/code/code-looked.ts) all go by.
 */

import type { Site } from '../../../runtime/observer/sites.ts';
import { isPathShown, type PathsShown } from '../../protocol/seen/paths-shown.ts';
import { callsIn } from './calls-told.ts';
import { atItsWords } from './spots.ts';
import { type StepOutline, standStoppedOn, standsOf, standsShown } from './stands.ts';

/** Where a stream stopped: the step it had run by then, and where its code stood. */
export interface Stopped {
  readonly site: Site | undefined;
  readonly step: number | undefined;
}

/**
 * What says the line a stop of a stream stands on by the `paths` shown, `steps` all held of what
 * it ran: **a path hidden is never stood on** (the human's ruling). Where the stop's code stood, if
 * that path is shown; else the line of shown code that called it, the last stand its nearest
 * caller with one had begun by then: a wait, a return or a failure inside a library stands on
 * the line that called the library. None where no shown line called it, or the record no longer
 * holds the line it stopped on: a library's function run as a job by a library, before it calls
 * shown code and once that returned. A stop whose code stood nowhere stands on no line either,
 * and is a place all the same: only a hidden one with none is no place.
 * Rejected: the last shown stand of a call not ended by then, which a failure has none of, its
 * calls unwound by the time it is told.
 */
export function linesStoppedOn(
  steps: readonly StepOutline[],
  paths: PathsShown,
): (stop: Stopped) => Site | undefined {
  const shown = standsShown(steps, paths);
  return ({ site, step }) => {
    if (site === undefined || isPathShown(paths, site.module)) {
      return site;
    }
    const by = step ?? Number.NEGATIVE_INFINITY;
    const stood = standStoppedOn(
      standsOf(steps).filter((stand) => stand.step <= by),
      site,
    );
    const callers = stood === undefined ? [] : [...callsIn(steps).callersOf(stood.frame)];
    const begunBy = (caller: number) =>
      shown.findLast((stand) => stand.frame === caller && stand.step <= by);
    return atItsWords(callers.map(begunBy).find((stand) => stand !== undefined)?.site);
  };
}

/** Whether `stop` is a place by `lineOf` (`linesStoppedOn`): all but one in a hidden path no shown line called. */
export const isStoodOn = (stop: Stopped, lineOf: (stop: Stopped) => Site | undefined): boolean =>
  stop.site === undefined || lineOf(stop) !== undefined;
