/**
 * The scale of the timeline's columns: what the page's slider sets and the layout (columns.ts) is
 * laid at. In turns, so its middle is the width a column has by itself and each turn doubles or
 * halves it; any value between is a scale too, the slider moving through them all.
 */

/**
 * The page's own scale of the timeline: how many times its columns are doubled, or halved below
 * none. Where the browser keeps it (frame/layout/kept-state.ts).
 */
export const scaleKey = 'ista-playground-timeline-scale';

/** Whether `value` is a scale the slider can stand at. */
export const isScaleTurns = (value: unknown): value is number =>
  typeof value === 'number' && Math.abs(value) <= scaleTurns;

/** How far the scale goes either way of the width a column has by itself, its middle. */
export const scaleTurns = 2;

/** How wide a column is at `turns` of the scale, of 1. */
export const scaleOf = (turns: number): number => 2 ** turns;
