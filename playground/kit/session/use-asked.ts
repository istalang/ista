/**
 * What a command answered, for a component that shows it: asked again whenever `key` changes,
 * and never shown under a key it was not asked for, so a slow answer of one context is not drawn
 * as another's.
 */

import { useEffect, useRef, useState } from 'react';

interface Held<Answer> {
  readonly key: string;
  readonly answer: Answer | undefined;
}

/** The answer of `ask` for `key`; undefined while it is awaited, where it threw, or with no key. */
export function useAsked<Answer>(
  key: string | undefined,
  ask: () => Promise<Answer | undefined>,
): Answer | undefined {
  const [held, setHeld] = useState<Held<Answer> | undefined>(undefined);
  const asking = useRef(ask);
  asking.current = ask;
  useEffect(() => {
    if (key === undefined) {
      return;
    }
    let isCurrent = true;
    const keep = (answer: Answer | undefined) => {
      if (isCurrent) {
        setHeld({ key, answer });
      }
    };
    asking.current().then(keep, () => keep(undefined));
    return () => {
      isCurrent = false;
    };
  }, [key]);
  return held !== undefined && held.key === key ? held.answer : undefined;
}
