/**
 * What a command answered, for a component that shows it: asked again whenever `key` changes,
 * and never shown under a key it was not asked for, so a slow answer of one context is not drawn
 * as another's.
 */

import { useEffect, useRef, useState } from 'react';
import { latestAsked } from './latest-asked.ts';

/** A question: what tells it from another, and how it is asked. */
export interface Asked<Answer> {
  readonly key: string;
  readonly ask: () => Promise<Answer | undefined>;
}

interface Held<Answer> {
  readonly key: string;
  readonly answer: Answer | undefined;
}

/** The answer of `asked`; undefined while it is awaited, where it threw, or with nothing to ask. */
export function useAsked<Answer>(asked: Asked<Answer> | undefined): Answer | undefined {
  const [held, setHeld] = useState<Held<Answer> | undefined>(undefined);
  const [begun] = useState(latestAsked);
  const latest = useRef(asked);
  latest.current = asked;
  const key = asked?.key;
  useEffect(() => {
    const isLatest = begun();
    const keep = (answer: Answer | undefined) => {
      if (key !== undefined && isLatest()) {
        setHeld({ key, answer });
      }
    };
    latest.current?.ask().then(keep, () => keep(undefined));
    return () => {
      begun();
    };
  }, [key, begun]);
  return held !== undefined && held.key === key ? held.answer : undefined;
}
