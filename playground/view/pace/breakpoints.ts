/**
 * The breakpoints as the page shows and changes them (docs/arch/playground.md, Breakpoints), one
 * reading for the margin of every code and the debugger's list. Which line each stands on is the
 * session's to say: a change is all of them sent again, and what is drawn is what it told.
 */

import type { Breakpoint, CommandOf, Viewed } from '@istalang/ista/playground';
import type { BreakpointDot } from '../../kit/source/breakpoint-dot.ts';
import type { Looked } from '../history/position.ts';

type Held = Pick<Viewed, 'breakpoints'>;
type Line = Pick<Breakpoint, 'module' | 'line'>;

const isAt = (one: Line, other: Line): boolean =>
  one.module === other.module && one.line === other.line;

/** The dots of the module `module`, by line. */
export const dotsIn = (
  { breakpoints }: Held,
  module: string | undefined,
): ReadonlyMap<number, BreakpointDot> =>
  new Map(
    breakpoints.at
      .filter((each) => each.module === module)
      .map(({ line, on, stands }) => {
        const stopped = stands ? 'on' : 'idle';
        return [line, on && breakpoints.on ? stopped : 'off'];
      }),
  );

const all = (at: readonly Breakpoint[], on: boolean): CommandOf<'breakpoints'> => ({
  kind: 'breakpoints',
  at: at.map(({ module, line, on: its }) => ({ module, line, on: its })),
  on,
});

/** One set on `line`, or the one there taken away. Setting one has the run stop at them again. */
export function toggled({ breakpoints: { at, on } }: Held, line: Line): CommandOf<'breakpoints'> {
  const others = at.filter((each) => !isAt(each, line));
  return others.length < at.length
    ? all(others, on)
    : all([...others, { module: line.module, line: line.line, on: true }], true);
}

/** The one on `line` switched on or off. */
export const switched = ({ breakpoints: { at, on } }: Held, line: Line): CommandOf<'breakpoints'> =>
  all(
    at.map((each) => (isAt(each, line) ? { ...each, on: !each.on } : each)),
    on,
  );

/** The run stopping at them, or at none, each keeping its place. */
export const allSwitched = ({ breakpoints: { at, on } }: Held): CommandOf<'breakpoints'> =>
  all(at, !on);

/** The run standing at a breakpoint, in the word every place says it by. */
export const AT_BREAKPOINT = 'At a breakpoint';

/** Whether the page stands where a breakpoint stopped the run: at `looked`, or at the present. */
export function isAtHit(
  { hit, moments, run }: Pick<Viewed, 'hit' | 'moments' | 'run'>,
  looked: Looked | undefined,
): boolean {
  if (hit === undefined) {
    return false;
  }
  return looked === undefined
    ? run?.life === 'live' && run.paused && hit.moment === moments.length - 1
    : looked.place.moment === hit.moment && looked.place.step === hit.step;
}
