/**
 * The panels listed, each at the place it says it stands at (docs/arch/playground-plugins.md,
 * Where a panel stands): the side panels with the sections at their foot, the bottom panel's tabs, and what
 * opens as a tab of the main area. A value of the list alone, so where a panel is drawn and
 * where `open` leads are read off one thing.
 *
 * A section whose `under` names no side panel stands as a side panel of its own, and the page
 * says so: a panel written for another page's panels is still reached.
 */

import { type PanelIcon, panelNamed, type Viewed } from '@istalang/ista/playground';
import type { PanelShown } from './panels-listed.ts';

/** A side panel: what its icon opens, and the sections at its foot. */
export interface SidePanel {
  readonly panel: PanelShown;
  readonly icon: PanelIcon;
  readonly sections: readonly PanelShown[];
}

export interface PanelsPlaced {
  readonly sides: readonly SidePanel[];
  readonly bottom: readonly PanelShown[];
  readonly main: readonly PanelShown[];
  /** What the page says of each panel that stands elsewhere than it asked. */
  readonly strays: readonly string[];
}

/** The icon of a panel that stands on its own for want of the panel it named. */
const strayIcon: PanelIcon = 'box';

/** Where a panel stands, for whoever shows it: its side panel and section, or its tab. */
export type Standing =
  | { readonly at: 'side'; readonly side: string; readonly section: string | undefined }
  | { readonly at: 'bottom' | 'main' };

const iconOf = ({ place }: PanelShown): PanelIcon | undefined =>
  place.at === 'side' && 'icon' in place ? place.icon : undefined;

const underOf = ({ place }: PanelShown): string | undefined =>
  place.at === 'side' && 'under' in place ? place.under : undefined;

/** `panels` at their places; `standIns` are those listing them, by which a section's `under` is read. */
export function panelsPlaced(
  panels: readonly PanelShown[],
  standIns: Viewed['standIns'],
): PanelsPlaced {
  const withIcon = panels.flatMap((panel) => {
    const icon = iconOf(panel);
    return icon === undefined ? [] : [{ panel, icon }];
  });
  /** The side panel each section asked for, by the one rule of a panel's name. */
  const asked = panels.flatMap((panel) => {
    const under = underOf(panel);
    if (under === undefined) {
      return [];
    }
    const by = panel.kind === 'plugged' ? panel.standIn : undefined;
    const holder = panelNamed(under, by, standIns);
    return [{ panel, under, holder: withIcon.find((side) => side.panel.key === holder) }];
  });
  const strays = asked.filter(({ holder }) => holder === undefined);
  return {
    sides: [
      ...withIcon.map((side) => ({
        ...side,
        sections: asked.flatMap(({ panel, holder }) => (holder === side ? [panel] : [])),
      })),
      ...strays.map(({ panel }) => ({ panel, icon: strayIcon, sections: [] })),
    ],
    bottom: panels.filter(({ place }) => place.at === 'bottom'),
    main: panels.filter(({ place }) => place.at === 'main'),
    strays: strays.map(
      ({ panel, under }) =>
        `${panel.title} asked to stand under “${under}”, which is no side panel of this page: it stands on its own.`,
    ),
  };
}

/** Where the panel `key` stands in `placed`; none for one not listed. */
export function standingOf(
  { sides, bottom, main }: PanelsPlaced,
  key: string,
): Standing | undefined {
  const side = sides.find(
    ({ panel, sections }) => panel.key === key || sections.some((each) => each.key === key),
  );
  if (side !== undefined) {
    return { at: 'side', side: side.panel.key, section: side.panel.key === key ? undefined : key };
  }
  if (bottom.some((panel) => panel.key === key)) {
    return { at: 'bottom' };
  }
  return main.some((panel) => panel.key === key) ? { at: 'main' } : undefined;
}
