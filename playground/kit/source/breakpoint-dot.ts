/**
 * A breakpoint's dot in the margin of code and how it is drawn: the page's editor takes classes
 * alone, and draws by these (page.css).
 */

/** Stopped at, switched off, or on a line nothing runs on. */
export type BreakpointDot = 'on' | 'off' | 'idle';

export const dotClasses: Readonly<Record<BreakpointDot, string>> = {
  on: 'ista-dot ista-dot-on',
  off: 'ista-dot ista-dot-off',
  idle: 'ista-dot ista-dot-idle',
};

/** Where one would be set: the line pointed at. */
export const DOT_OFFERED = 'ista-dot ista-dot-offered';
