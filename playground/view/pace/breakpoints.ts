/**
 * The breakpoints as the page draws them (docs/arch/playground.md, Breakpoints), one reading for
 * the margin of every code and the debugger's list.
 *
 * **A session's line is of the text of the build in use,** and the code shown may be of another: an
 * editor's typed since, a project's file as it stands while no build of it works. So each is drawn
 * where its line is in the text shown, and a press is told as the line it is in the build
 * (`dotsOver`, `pressedAt`), by the lines the two texts share.
 */

import { type CommandOf, linesMoved, type Viewed } from '@istalang/ista/playground';
import type { BreakpointDot } from '../../kit/source/breakpoint-dot.ts';
import { type BaseSession, tell } from '../base-session.ts';
import { type Looked, lookedAt } from '../history/position.ts';

type Dots = ReadonlyMap<number, BreakpointDot>;

/** The dots of the module `module`, by the lines of the text of the build in use. */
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

/**
 * What a press beside the line `line` of `shown` asks of the session: the line it is in the text
 * `built`; with nothing built, itself, and the text it is of with it.
 */
export function pressedAt(
  module: string,
  line: number,
  { shown, built }: { readonly shown: string; readonly built: string | undefined },
): CommandOf<'breakpoint'> {
  return {
    kind: 'breakpoint',
    module,
    line: linesMoved(shown, built ?? shown)(line),
    change: 'toggle',
    ...(built === undefined && { texts: { [module]: shown } }),
  };
}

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
