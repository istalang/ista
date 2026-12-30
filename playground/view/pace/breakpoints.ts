/**
 * The breakpoints as the page draws them (docs/arch/playground.md, Breakpoints), one reading for
 * the margin of every code and the debugger's list.
 *
 * **A session's line is of the newest build's text,** and the code shown may be of another: an
 * editor's typed since, a project's file as it stands while no build of it works. So each is drawn
 * where its line is in the text shown, and a press is told as the line it is in the build
 * (`dotsOver`, `lineBuilt`), by the lines the two texts share.
 */

import { linesMoved, type Viewed } from '@istalang/ista/playground';
import type { BreakpointDot } from '../../kit/source/breakpoint-dot.ts';
import { type BaseSession, tell } from '../base-session.ts';
import { type Looked, lookedAt } from '../history/position.ts';

type Dots = ReadonlyMap<number, BreakpointDot>;

/** The dots of the module `module`, by the lines of the newest build's text. */
export const dotsIn = (
  { breakpoints }: Pick<Viewed, 'breakpoints'>,
  module: string | undefined,
): Dots =>
  new Map(
    breakpoints.at
      .filter((each) => each.module === module)
      .map(({ line, on, stands }) => {
        const stopped = stands ? 'on' : 'idle';
        return [line, on && breakpoints.on ? stopped : 'off'];
      }),
  );

/** `dots`, by the lines of the text `built`, by those of `shown`; as they are with nothing built. */
export function dotsOver(dots: Dots, built: string | undefined, shown: string): Dots {
  const moved = linesMoved(built ?? shown, shown);
  return dots.size === 0 ? dots : new Map([...dots].map(([line, dot]) => [moved(line), dot]));
}

/** The line of the text `built` that the line `line` of `shown` is; itself with nothing built. */
export const lineBuilt = (line: number, shown: string, built: string | undefined): number =>
  linesMoved(shown, built ?? shown)(line);

/** With a line of `module`: the text `shown` it is of, where nothing is `built` to say it by. */
export const textGiven = (
  module: string,
  shown: string,
  built: string | undefined,
): { readonly texts?: Readonly<Record<string, string>> } =>
  built === undefined ? { texts: { [module]: shown } } : {};

/** The run standing at a breakpoint, in the word every place says it by. */
export const AT_BREAKPOINT = 'At a breakpoint';

/** Whether `looked` is where a breakpoint stopped the run. */
export const isAtHit = ({ hit }: Pick<Viewed, 'hit'>, looked: Looked | undefined): boolean =>
  hit !== undefined && looked?.place.moment === hit.moment && looked.place.step === hit.step;

/**
 * Plays on from where the page looks: to the next breakpoint come to after it, a run that is over
 * too, else by running. The page looks at the present until it hears where the run stopped.
 */
export function playOn(session: BaseSession): void {
  const place = lookedAt(session.now)?.place;
  session.look(undefined);
  const { moment, step } = place ?? {};
  const from =
    moment === undefined ? {} : { from: step === undefined ? { moment } : { moment, step } };
  tell(session, { kind: 'play', ...from });
}
