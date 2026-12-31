/**
 * How the panels of the main area are drawn among its tabs (../code/code-pane.tsx): the code's
 * place knows the tabs and nothing of panels, so what draws one is handed to it.
 */

import type { ReactNode } from 'react';
import { type OpenFiles, type OpenPanel, tabId } from '../code/open-files.ts';
import { PanelInMain, PanelTab } from './panel-tabs.tsx';
import type { PanelShown } from './panels-listed.ts';

/** The drawing of the panels `panels` among the tabs `open` holds. */
export const mainPanels = (panels: readonly PanelShown[], open: OpenFiles) => ({
  tab: (tab: OpenPanel, isShown: boolean): ReactNode => (
    <PanelTab isShown={isShown} key={tabId(tab)} open={open} panels={panels} tab={tab} />
  ),
  /** The panel itself; none for one listed no more, which leaves the code in front. */
  drawn: (tab: OpenPanel): ReactNode | undefined => {
    const panel = panels.find(({ key }) => key === tab.key);
    return panel && <PanelInMain at={{ panel, item: { of: tab.item } }} key={tabId(tab)} />;
  },
});
