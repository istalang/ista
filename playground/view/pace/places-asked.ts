/**
 * The places of what ran as the timeline holds them, by the first moment of each stretch: asked of
 * the session (`places`) as the run goes on, only of what went on since. All of them are asked
 * again once a record let steps go, and only while nothing plays: a loop lets some go at every turn.
 *
 * One ask at a time, each for all that came meanwhile, never the latest alone (kit's `useAsked`): a
 * program that plays tells moments faster than they are answered, and none would ever be kept.
 */

import {
  isPlaying,
  type PathsShown,
  type Place,
  resultOf,
  type StretchPlaces,
  type Viewed,
} from '@istalang/ista/playground';
import { useEffect, useRef, useState } from 'react';
import type { BaseSession } from '../base-session.ts';

export type PlacesHeld = ReadonlyMap<number, StretchPlaces>;

/** The first place `stream` ran, of those `held`; none while none of it is held. */
export function firstPlaceOf(
  held: PlacesHeld,
  { moments }: Pick<Viewed, 'moments'>,
  stream: string,
): Place | undefined {
  for (const moment of moments) {
    const first = moment.stream === stream ? held.get(moment.moment)?.places[0] : undefined;
    if (first !== undefined) {
      return first;
    }
  }
  return undefined;
}

interface Held {
  /** The run and the reading they are of. */
  readonly of: string;
  /** What the records had let go of as they were asked. */
  readonly gone: string;
  /** The last moment they were asked of. */
  readonly upTo: number;
  readonly places: PlacesHeld;
}

/** No place held: of a run none was asked of yet, or a page that asks for none. */
export const noPlaces: PlacesHeld = new Map();

const nothing: Held = { of: '', gone: '', upTo: -1, places: noPlaces };

/** From where each record holds its steps. */
const goneOf = ({ records }: Viewed): string =>
  JSON.stringify(
    [...records.values()].map(({ authorsFrom, othersFrom }) => [authorsFrom, othersFrom]),
  );

/** The places of `session`'s run, of the lines `paths` shows: one value while the choice is one. */
export function usePlaces({ now, command }: BaseSession, paths: PathsShown): PlacesHeld {
  const [held, setHeld] = useState(nothing);
  const asking = useRef<string>(undefined);
  const { run, moments } = now;
  const of = `${run?.run}:${JSON.stringify(paths)}`;
  const kept = held.of === of ? held : nothing;
  const gone = isPlaying(now) ? kept.gone : goneOf(now);
  const last = moments.length - 1;
  useEffect(() => {
    const from = kept.gone === gone ? kept : nothing;
    const asked = `${of}:${gone}`;
    if (from.upTo >= last || asking.current === asked) {
      return;
    }
    asking.current = asked;
    const keep = (stretches: readonly StretchPlaces[]) => {
      asking.current = undefined;
      const places = stretches.map((stretch) => [stretch.moment, stretch] as const);
      setHeld({ of, gone, upTo: last, places: new Map([...from.places, ...places]) });
    };
    command({ kind: 'places', after: from.upTo, paths }).then(
      (answer) => keep(resultOf(answer)?.stretches ?? []),
      () => keep([]),
    );
  }, [of, gone, last, kept, paths, command]);
  return kept.places;
}
