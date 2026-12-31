/**
 * The position looked at (docs/arch/playground.md, The record): one place in the run's history
 * for the whole page, or the present. The page's own, held by its view (`Viewed.position`), never
 * a state of the session: nothing of it is sent but the questions to the record, and the pause a
 * look at the past begins with.
 *
 * - **A moment, and a step inside its stretch:** the steps a stop owns (stretches.ts) are looked
 *   at before the stop itself, which is its own last step. So the order of every place is the
 *   moments' order, whatever stream each is of.
 * - **The newest place is the present:** at the last moment there is nothing after it, so the page
 *   says how the run stands there, never that it replays (the view's `look` makes it so).
 * - **Looking back pauses, and Play looks at the present again:** a program that went on while
 *   its past is read would move the clock and the calls under the person's eyes.
 * - **It selects the context it is in, and selecting never moves it:** what is selected is whose
 *   stack and values are read, as they stood at the position. The view derives the one from the
 *   other (src/playground/page/view.ts).
 */

import type { Moment } from '@istalang/ista/playground';
import {
  type Place,
  type Position,
  type RanBy,
  ranOf,
  type Viewed,
} from '@istalang/ista/playground';
import { type BaseSession, tell } from '../base-session.ts';
import { isPlaying } from '../pace/pace.ts';

/** Looking at what already ran, in the word every place names it by. */
export const REPLAY = 'Replay';

/** What the page looks at: the place, its moment, whose it is, and the step of that stream it is at. */
export interface Looked {
  readonly place: Place;
  readonly moment: Moment;
  readonly ran: RanBy;
  readonly step: number | undefined;
}

/** What the page looks at in what already ran; undefined at the present. */
export function lookedAt({
  position,
  moments,
}: Pick<Viewed, 'position' | 'moments'>): Looked | undefined {
  const moment = position && moments[position.moment];
  return position === undefined || moment === undefined
    ? undefined
    : {
        place: position,
        moment,
        ran: ranOf(moment.stream),
        step: position.step ?? moment.step,
      };
}

/**
 * Looks at `position`. Looking back pauses a program that plays: nothing passes while what
 * already ran is read.
 */
export function lookBack(
  session: Pick<BaseSession, 'now' | 'command' | 'say' | 'look'>,
  position: Position,
): void {
  if (isPlaying(session.now)) {
    tell(session, { kind: 'pause' });
  }
  session.look(position);
}

/** The page's own switch for a step into a library's lines, the timeline's and the debugger's. */
export const intoLibrariesKey = 'into-libraries';

/** The newest place of the run; none with nothing run. */
export function newestPlace({
  run,
  moments,
}: Pick<Viewed, 'run' | 'moments'>): Position | undefined {
  return run === undefined || moments.length === 0
    ? undefined
    : { run: run.run, moment: moments.length - 1 };
}
