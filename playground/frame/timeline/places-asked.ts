/**
 * The places of what ran as the timeline holds them, by the first moment of each stretch: asked of
 * the session (`places`) as the run goes on, only of what went on since. All of them are asked
 * again once a record let steps go, and only while nothing plays: a loop lets some go at every turn.
 *
 * One ask at a time, each for all that came meanwhile, never the latest alone (kit's `useAsked`): a
 * program that plays tells moments faster than they are answered, and none would ever be kept.
 */

import { resultOf, type StretchPlaces, type Viewed } from '@istalang/ista/playground';
import { useEffect, useRef, useState } from 'react';
import type { BaseSession } from '../../view/base-session.ts';
import { isPlaying } from '../../view/pace/pace.ts';

export type PlacesHeld = ReadonlyMap<number, StretchPlaces>;

interface Held {
  /** The run and the reading they are of. */
  readonly of: string;
  /** What the records had let go of as they were asked. */
  readonly gone: string;
  /** The last moment they were asked of. */
  readonly upTo: number;
  readonly places: PlacesHeld;
}

const nothing: Held = { of: '', gone: '', upTo: -1, places: new Map() };

/** From where each record holds its steps. */
const goneOf = ({ records }: Viewed): string =>
  JSON.stringify(
    [...records.values()].map(({ authorsFrom, othersFrom }) => [authorsFrom, othersFrom]),
  );

/** The places of `session`'s run; a library's lines among them with `libraries`. */
export function usePlaces({ now, command }: BaseSession, libraries: boolean): PlacesHeld {
  const [held, setHeld] = useState(nothing);
  const asking = useRef<string>(undefined);
  const { run, moments } = now;
  const of = `${run?.run}:${libraries}`;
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
    command({ kind: 'places', after: from.upTo, libraries }).then(
      (answer) => keep(resultOf(answer)?.stretches ?? []),
      () => keep([]),
    );
  }, [of, gone, last, kept, libraries, command]);
  return kept.places;
}
