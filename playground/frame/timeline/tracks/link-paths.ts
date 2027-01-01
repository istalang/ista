/**
 * Where the lines of the tracks lie (model/links.ts; the canvas, Timeline: who started a lane), in
 * pixels from the left and the top of the tracks: what links.tsx draws, and where a row a line
 * goes over is left open.
 *
 * - **From the edge of a mark:** the lines are laid over the rows (links.tsx), so one begins
 *   where the mark it leaves ends, and one back ends at the edge of the line it joins.
 * - **A corner no rounder than there is room for:** a scale that narrows the columns leaves a
 *   lane beginning a few pixels after its maker's mark.
 */

import type { Layout } from '../model/columns.ts';
import type { LaneLink } from '../model/links.ts';

/** How round a line turns. */
const corner = 9;
/** From a mark's middle to its edge, where a line leaves it. */
const markEdge = 6;
/** From a row's middle to the edge of its line, where a line back joins it. */
const lineEdge = 2;
/** How wide a row is left open where a line goes over it: about 4px on each side. */
export const GAP = 10;

/** A line as drawn: its path, and where it goes over the rows it passes. */
export interface LinkDrawn extends Pick<LaneLink, 'kind' | 'inScope' | 'over'> {
  readonly path: string;
  /** Where it goes up or down, from the left of the tracks. */
  readonly crossesAt: number;
}

/** What says where a row and a column are, in pixels. */
interface Placed {
  readonly layout: Pick<Layout, 'columns' | 'present'>;
  readonly rowHeight: number;
  /** A row's middle, from its top: where its line and its marks are. */
  readonly middle: number;
}

/**
 * Where `link` lies (the banner). A line leaves a maker's mark downwards and meets the lane where
 * it begins; one back leaves the lane's end sideways and meets the maker where it goes on.
 */
function pathOf(
  { kind, lane, parent }: LaneLink,
  { layout: { columns, present }, rowHeight, middle }: Placed,
): Pick<LinkDrawn, 'path' | 'crossesAt'> {
  const yOf = (row: number) => row * rowHeight + middle;
  const down = Math.sign(lane.row - parent.row);
  const [laneY, parentY] = [yOf(lane.row), yOf(parent.row)];
  const of = columns[parent.column];
  const its = columns[lane.column];
  if (kind === 'started') {
    const x = of?.mark ?? present;
    const to = its?.left ?? present;
    const round = Math.max(0, Math.min(corner, to - x, Math.abs(laneY - parentY) - markEdge));
    return {
      path: `M${x} ${parentY + down * markEdge}V${laneY - down * round}Q${x} ${laneY} ${x + round} ${laneY}H${to}`,
      crossesAt: x,
    };
  }
  const x = of?.left ?? present;
  const from = Math.min(x, (its?.mark ?? present) + markEdge);
  const round = Math.max(0, Math.min(corner, x - from, Math.abs(laneY - parentY) - lineEdge));
  return {
    path: `M${from} ${laneY}H${x - round}Q${x} ${laneY} ${x} ${laneY - down * round}V${parentY + down * lineEdge}`,
    crossesAt: x,
  };
}

/** `links` as drawn. */
export const linksDrawn = (links: readonly LaneLink[], placed: Placed): readonly LinkDrawn[] =>
  links.map((link) => {
    const { kind, inScope, over } = link;
    return { kind, inScope, over, ...pathOf(link, placed) };
  });

/**
 * Where the row numbered `row` is left open: under each of `lines` that goes over it, a place
 * once, since the lanes one stretch started go over a row at one place.
 */
export const gapsIn = (lines: readonly LinkDrawn[], row: number): readonly number[] => [
  ...new Set(lines.flatMap(({ over, crossesAt }) => (over.includes(row) ? [crossesAt] : []))),
];
