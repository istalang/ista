/**
 * How the page is divided (docs/arch/playground-plugins.md, Where a panel stands): the width of the side panel,
 * the height of the bottom panel, bar and all, and which side panel is open, if any. A person's
 * choice, kept by the browser; what they never set is the page's own.
 */

import { useKept } from '../../layout/kept-state.ts';

/** What a person set of the page's division, sizes in pixels. */
export interface Division {
  readonly side?: number;
  readonly bottom?: number;
  /** The side panel last chosen, by its key. */
  readonly sidePanel?: string;
  /** Whether the side panel is shut, where it stands beside the main area. */
  readonly isSideShut?: boolean;
  /** Whether the bottom panel is shut: its bar alone is drawn. */
  readonly isBottomShut?: boolean;
}

/** What may be dragged. */
export type Part = 'side' | 'bottom';

/** The least each may be made, in pixels, and the most, as a part of the page. */
export const limits: Readonly<Record<Part, { readonly least: number; readonly most: number }>> = {
  side: { least: 180, most: 0.5 },
  bottom: { least: 116, most: 0.6 },
};

/** Where the browser keeps what a person set. */
export const divisionKey = 'ista-playground-division';

const isSize = (value: unknown): boolean =>
  value === undefined || (typeof value === 'number' && Number.isFinite(value) && value > 0);

function isDivision(value: unknown): value is Division {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const { side, bottom, sidePanel, isSideShut, isBottomShut } = value as Record<string, unknown>;
  return (
    [side, bottom].every(isSize) &&
    (sidePanel === undefined || typeof sidePanel === 'string') &&
    [isSideShut, isBottomShut].every((shut) => shut === undefined || typeof shut === 'boolean')
  );
}

const none: Division = {};

/** The page's division, and how a part of it is set; `undefined` gives one back to the page. */
export function useDivision(): readonly [
  Division,
  <Key extends keyof Division>(part: Key, value: Division[Key] | undefined) => void,
] {
  const [division, setDivision] = useKept(divisionKey, isDivision, none);
  return [
    division,
    (part, value) =>
      setDivision((held) => {
        const { [part]: _, ...others } = held;
        return value === undefined ? others : { ...others, [part]: value };
      }),
  ];
}
