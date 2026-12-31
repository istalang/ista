/**
 * The breakpoints as the page plays to them (docs/arch/playground.md, Breakpoints); a file's
 * margin draws and changes them (../../editor/breakpoints/margin-dots.ts).
 */

import { barePlace } from '@istalang/ista/playground';
import { type BaseSession, tell } from '../base-session.ts';
import { lookedAt } from '../history/position.ts';

/**
 * Plays on from where the page looks: to the next breakpoint come to after it, a run that is over
 * too, else by running. The page looks at the present until it hears where the run stopped.
 */
export function playOn(session: BaseSession): void {
  const place = lookedAt(session.now)?.place;
  session.look(undefined);
  tell(session, {
    kind: 'play',
    ...(place !== undefined && { from: barePlace(place) }),
  });
}
