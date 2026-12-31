/**
 * What a place of the page gives the panel drawn in it (docs/arch/playground-plugins.md, Where a panel stands):
 * which place it is, and the bar there, if the place has one. Read by the kit's own blocks (a
 * panel's head, its buttons in the bar), so a panel is written once for wherever it stands.
 */

import type { PanelPlace } from '@istalang/ista/playground';
import { createContext } from 'react';

/**
 * Where the panel drawn inside stands: a side panel of its own, a section under one, a tab of
 * the bottom panel or of the main area; none where it is drawn alone.
 */
export const PanelStands = createContext<PanelPlace['at'] | 'section' | undefined>(undefined);

/**
 * The bar of the place a panel is drawn in: its element once it is mounted (none before), or
 * undefined where the place has no bar.
 */
export const BarGiven = createContext<Element | null | undefined>(undefined);
