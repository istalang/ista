/**
 * A section the page is led into (fold.tsx): the opening of a panel at one of its rows unfolds
 * the section holding that row, once.
 *
 * - **A lead is an event, followed once in an effect and remembered,** never derived from where
 *   the row stands: derived, a row that moved to another section would unfold that one too, and
 *   a lead dropped (a new run) would undo what was folded since.
 */

import { useEffect } from 'react';
import { usePageState } from '../../page-state.ts';

/** The page's key of whether the section `name` is folded. */
export const foldedKey = (name: string): string => `folded:${name}`;

/**
 * Unfolds the section `name` once for each `led`: what led the page here, by its identity (the
 * opening of a panel at one of its rows), and the section holding that row then; nothing while
 * neither is given. `key` keeps which lead was followed, one per panel.
 */
export function useLedInto(key: string, led: unknown, name: string | undefined): void {
  const [followed, setFollowed] = usePageState<unknown>(`led:${key}`, undefined);
  const [, setFolded] = usePageState(foldedKey(name ?? ''), false);
  useEffect(() => {
    if (led !== undefined && led !== followed && name !== undefined) {
      setFolded(false);
      setFollowed(led);
    }
  });
}
