/**
 * What a page looks at and what is selected in it, one following the other (page/view.ts holds both).
 *
 * - **The newest place is the present:** at the last moment nothing ran since, so a page shows how
 *   the run stands, never a replay of it, whoever ran it selected.
 * - **The later wins:** the context of the place looked at, or the one chosen by hand there.
 * - **Paused at the present with none ever chosen, the context that ran last is selected:** a step
 *   goes from the line somebody stands on.
 * - **The present has a line stood on too** (`standingLine`), for every shell's code alike: where
 *   what is selected waits or failed, or with nothing selected whoever stopped last; paused, where
 *   it ran to, over by then or not. While the program plays, what is over and did not fail stands
 *   nowhere, what ran lines as it waited (`ran`) stopped nowhere new, and with nothing selected a
 *   library's line is no place to be taken to. Once the run is over only a failure has a line.
 */

import { isOfLibrary } from '../../foundation/language/names/code-owner.ts';
import type { Site } from '../../runtime/observer/sites.ts';
import type { Place } from '../protocol/place.ts';
import { type RanBy, ranOf, streamOf } from '../protocol/ran-by.ts';
import { isPaused, isPlaying } from './pace.ts';
import type { Moment } from './stretches.ts';

/** A place looked at in what already ran, of the run `run`. */
export interface Position extends Place {
  readonly run: number;
}

/** What of a page's view says where it looks. */
interface Looking {
  readonly position: Position | undefined;
  readonly moments: readonly Moment[];
  readonly run: { readonly life: string; readonly paused: boolean } | undefined;
}

/** What was last selected by hand, and where the page looked by then. */
export interface Chosen {
  readonly ran: RanBy | undefined;
  readonly at: Position | undefined;
}

export const nothingChosen: Chosen = { ran: undefined, at: undefined };

/** Where a page asked to look at `asked` looks, and what is chosen with it (the banner). */
export function lookingAt(
  { moments }: Pick<Looking, 'moments'>,
  asked: Position | undefined,
  chosen: Chosen,
): { readonly position: Position | undefined; readonly chosen: Chosen } {
  const last = moments.at(-1);
  return asked === undefined ||
    last === undefined ||
    asked.moment !== last.moment ||
    asked.step !== undefined
    ? { position: asked, chosen }
    : { position: undefined, chosen: { ran: ranOf(last.stream), at: undefined } };
}

/** What is selected, looking at `position` with `chosen` the last choice by hand (the banner). */
export function selectionOf(
  { position, moments, run }: Looking,
  chosen: Chosen,
): RanBy | undefined {
  if (position === undefined) {
    const last = moments.at(-1);
    const isUnchosen = chosen === nothingChosen && isPaused({ run });
    return isUnchosen && last !== undefined ? ranOf(last.stream) : chosen.ran;
  }
  const moment = moments[position.moment];
  return moment === undefined || chosen.at === position ? chosen.ran : ranOf(moment.stream);
}

/** The line the program stands on at the present (the banner); none where it stands on none. */
export function standingLine({
  moments,
  run,
  selection,
}: Pick<Looking, 'moments' | 'run'> & { readonly selection: RanBy | undefined }): Site | undefined {
  const selected = selection && streamOf(selection);
  const paused = isPaused({ run });
  const playing = isPlaying({ run });
  const told = playing ? moments.filter(({ what }) => what.kind !== 'ran') : moments;
  const passed = new Set<string>();
  for (const { stream, what, site, stood } of told.toReversed()) {
    const isLast = !passed.has(stream) && (selected === undefined || stream === selected);
    passed.add(stream);
    const waits = stood.state === 'waiting' || stood.state === 'resting';
    const stands = paused || what.kind === 'failed' || (playing && waits);
    if (isLast && stands && site !== undefined) {
      const isElsewhere = playing && selected === undefined && isOfLibrary(site.module);
      if (!isElsewhere) {
        return site;
      }
    }
  }
  return undefined;
}
