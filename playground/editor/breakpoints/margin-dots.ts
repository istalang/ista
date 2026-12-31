/**
 * The breakpoints of a file as its margin draws and changes them (docs/arch/playground.md,
 * Breakpoints): the session's lines are of the text of the build in use, so a dot is drawn where
 * its line is in the text shown, and a press is told as the line it is in the build.
 */

import { type CommandOf, linesMoved, resultOf, type Viewed } from '@istalang/ista/playground';
import type { BreakpointDot } from '../../kit/source/breakpoint-dot.ts';
import type { BaseSession } from '../../view/base-session.ts';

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

/** The text of the file `module` in the build in use, asked of the session; none where no build has it. */
export const builtText = async (
  command: BaseSession['command'],
  module: string,
): Promise<string | undefined> => resultOf(await command({ kind: 'built', module }))?.text;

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
