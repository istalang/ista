/**
 * How the page is divided (docs/work/playground/plan.md § P5h): the widths of the explorer and of
 * the panels, the height of the timeline's tracks, and whether the explorer stands beside the
 * code. A person's choice, kept by the browser; what they never set is the page's own.
 */

import { usePageState } from '../../kit/page-state.ts';
import { browserStorage, keep, readKept } from './browser-storage.ts';

/** What a person set of the page's division, sizes in pixels. */
export interface Division {
  readonly explorer?: number;
  readonly panels?: number;
  readonly timeline?: number;
  readonly hasExplorer?: boolean;
}

/** What may be dragged. */
export type Part = 'explorer' | 'panels' | 'timeline';

/** The least each may be made, in pixels, and the most, as a part of the page. */
export const limits: Readonly<Record<Part, { readonly least: number; readonly most: number }>> = {
  explorer: { least: 140, most: 0.4 },
  panels: { least: 300, most: 0.62 },
  timeline: { least: 74, most: 0.55 },
};

/** Where the browser keeps what a person set. */
export const divisionKey = 'ista-playground-division';

const isSize = (value: unknown): boolean =>
  value === undefined || (typeof value === 'number' && Number.isFinite(value) && value > 0);

function isDivision(value: unknown): value is Division {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const { explorer, panels, timeline, hasExplorer } = value as Record<string, unknown>;
  return (
    [explorer, panels, timeline].every(isSize) &&
    (hasExplorer === undefined || typeof hasExplorer === 'boolean')
  );
}

const kept = (): Division => readKept(browserStorage(), divisionKey, isDivision) ?? {};

/** The page's division, and how a part of it is set; `undefined` gives one back to the page. */
export function useDivision(): readonly [
  Division,
  <Key extends keyof Division>(part: Key, value: Division[Key] | undefined) => void,
] {
  const [division, setDivision] = usePageState<Division | undefined>('division', undefined);
  const now = division ?? kept();
  return [
    now,
    (part, value) => {
      const { [part]: _, ...others } = now;
      const next: Division = value === undefined ? others : { ...others, [part]: value };
      setDivision(next);
      keep(browserStorage(), divisionKey, next);
    },
  ];
}
