/**
 * Where the lines of the tracks lie (link-paths.ts): from the edge of a mark to where a lane
 * begins, from a lane's end to where its maker goes on, and a corner that fits a narrow scale.
 */

import { describe, expect, it } from 'vitest';
import type { LaneLink } from '../model/links.ts';
import { gapsIn, linksDrawn } from './link-paths.ts';

const columns = [
  { left: 10, mark: 50 },
  { left: 90, mark: 130 },
  { left: 170, mark: 210 },
];
const placed = { layout: { columns, present: 250 }, rowHeight: 26, middle: 12.5 };

const link = (kind: LaneLink['kind'], lane: number, parent: number): LaneLink => ({
  kind,
  lane: { row: 2, column: lane },
  parent: { row: 0, column: parent },
  over: [1],
  inScope: true,
});

describe('a line of the tracks', () => {
  it("leaves its maker's mark downwards, turns and ends where the lane begins", () => {
    const [drawn] = linksDrawn([link('started', 1, 0)], placed);
    expect(drawn?.path).toBe('M50 18.5V55.5Q50 64.5 59 64.5H90');
    expect(drawn?.crossesAt).toBe(50);
  });

  it("leaves a lane's end sideways and joins its maker where that one goes on", () => {
    const [drawn] = linksDrawn([link('returned', 1, 2)], placed);
    expect(drawn?.path).toBe('M136 64.5H161Q170 64.5 170 55.5V14.5');
    expect(drawn?.crossesAt).toBe(170);
  });

  it('ends at the present for a lane that ran nothing yet', () => {
    const [drawn] = linksDrawn([link('started', 3, 2)], placed);
    expect(drawn?.path.endsWith('H250')).toBe(true);
  });

  it('turns no rounder than the room between a mark and the lane', () => {
    const narrow = {
      ...placed,
      layout: { columns: [columns[0], { left: 54, mark: 60 }], present: 70 },
    };
    const [drawn] = linksDrawn([link('started', 1, 0)], narrow as typeof placed);
    expect(drawn?.path).toBe('M50 18.5V60.5Q50 64.5 54 64.5H54');
  });

  it('leaves open the rows it goes over, where it goes up or down', () => {
    const lines = linksDrawn([link('started', 1, 0), link('returned', 1, 2)], placed);
    expect(gapsIn(lines, 1)).toEqual([50, 170]);
    expect(gapsIn(lines, 2)).toEqual([]);
    // Two lanes one stretch started pass a row at one place: one gap.
    const twice = linksDrawn([link('started', 1, 0), link('started', 2, 0)], placed);
    expect(gapsIn(twice, 1)).toEqual([50]);
  });
});
