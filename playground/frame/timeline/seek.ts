/**
 * The timeline's line moved by hand (docs/arch/playground.md, Stepping): dragged by its handle,
 * put where the ruler of times is pressed, or moved by the keys a slider takes. It looks at what
 * already ran and runs nothing.
 *
 * - **It snaps to lines:** of the stretch under the pointer, what set it going, the person's lines it
 *   ran and where it stopped, whichever is drawn nearest. Its right end is the newest place.
 * - **The lines of a stretch are read as the drag comes to it,** and kept for that drag alone: a
 *   drag goes over the same ones again and again. What was read for a pointer that went on
 *   meanwhile moves nothing.
 */

import {
  momentsOf,
  type Place,
  type Position,
  type Steps,
  stepsOwned,
  stretchesOf,
  type Viewed,
} from '@istalang/ista/playground';
import { useRef } from 'react';
import type { BaseSession } from '../../view/base-session.ts';
import { placesBefore } from '../../view/history/line-stood.ts';
import { lookBack } from '../../view/history/position.ts';
import { type StepsRead, stepsRead } from '../../view/history/steps-read.ts';
import { firstPlace, placeAfter, placeBefore } from './position-walk.ts';
import { alongOf } from './timeline-model.ts';

/** A spot of the ruler: a column, and how far into it, as the line is drawn (`LineAt`). */
export interface Spot {
  readonly column: number;
  readonly along: number;
}

/** Where a key of a slider moves the line. */
export type SeekKey = 'before' | 'after' | 'first' | 'newest';

/** The newest place of the run; none with nothing run. */
export function newestPlace({
  run,
  moments,
}: Pick<Viewed, 'run' | 'moments'>): Position | undefined {
  return run === undefined || moments.length === 0
    ? undefined
    : { run: run.run, moment: moments.length - 1 };
}

/** The places of the stretch drawn in the column `column`, each with how far along it is drawn. */
async function placesIn(
  viewed: Pick<Viewed, 'moments'>,
  column: number,
  read: StepsRead,
): Promise<readonly { readonly place: Place; readonly along: number }[]> {
  const stretches = stretchesOf(viewed.moments);
  const stretch = stretches[column];
  // That something began stands on no line: its first line is the nearest place.
  const first = stretch?.going.find(({ what }) => what.kind !== 'began');
  const last = stretch && momentsOf(stretch).at(-1);
  const { stop } = stretch ?? {};
  const owned: Steps | undefined = stop && stepsOwned(stretches, stop.moment);
  const steps = stop === undefined ? [] : await placesBefore(viewed, stop.moment, read);
  return [
    ...(first === undefined ? [] : [{ place: { moment: first.moment }, along: 0 }]),
    ...steps.flatMap((step) =>
      stop === undefined || owned === undefined
        ? []
        : [{ place: { moment: stop.moment, step }, along: alongOf(owned, step) }],
    ),
    ...(last === undefined || last === first ? [] : [{ place: { moment: last.moment }, along: 1 }]),
  ];
}

/** Moves the line of `session`'s page: to a spot of the ruler, or by a key. */
export function useSeek(session: BaseSession): {
  readonly to: (spot: Spot) => void;
  readonly by: (key: SeekKey) => void;
  /** The drag is over: what it read is let go of. */
  readonly over: () => void;
} {
  const { now: viewed } = session;
  const read = stepsRead(session.command);
  const columns = useRef(new Map<number, ReturnType<typeof placesIn>>());
  const asked = useRef(0);
  const newest = newestPlace(viewed);
  /** Goes to the newest place, unless the page is there. */
  const end = () => {
    if (viewed.position !== undefined) {
      look(Promise.resolve(newest));
    }
  };
  /** Looks at what `place` comes to, unless the line was moved again meanwhile. */
  const look = (place: Promise<Place | undefined>) => {
    asked.current += 1;
    const mine = asked.current;
    const run = viewed.run?.run;
    place
      .then((found) => {
        if (found !== undefined && run !== undefined && mine === asked.current) {
          lookBack(session, { ...found, run });
        }
      })
      .catch((error: unknown) => session.say(String(error)));
  };
  return {
    to: ({ column, along }) => {
      if (column >= stretchesOf(viewed.moments).length) {
        end();
        return;
      }
      const places = columns.current.get(column) ?? placesIn(viewed, column, read);
      columns.current.set(column, places);
      look(
        places.then((all) => {
          const far = (each: (typeof all)[number]) => Math.abs(each.along - along);
          return all.toSorted((one, other) => far(one) - far(other))[0]?.place;
        }),
      );
    },
    by: (key) => {
      if (key === 'before') {
        look(placeBefore(viewed, viewed.position, read));
      } else if (key === 'after' && viewed.position !== undefined) {
        look(placeAfter(viewed, viewed.position, read));
      } else if (key === 'first') {
        look(firstPlace(viewed, read));
      } else if (key === 'newest') {
        end();
      }
    },
    over: () => columns.current.clear(),
  };
}
