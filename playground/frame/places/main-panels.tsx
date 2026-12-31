/**
 * How the panels of the main area are drawn among its tabs (../code/code-pane.tsx): the code's
 * place knows the tabs and nothing of panels, so what draws one is handed to it.
 */

import type { ReactNode } from 'react';
import { type OpenFiles, type OpenPanel, tabId } from '../code/open-files.ts';
import type { PanelAt } from './panel/panel-standing.tsx';
import { PanelInMain, PanelTab } from './panel-tabs.tsx';
import type { PanelShown } from './panels-listed.ts';

/** The drawing of the panels `panels` among the tabs `open` holds. */
export function mainPanels(panels: readonly PanelShown[], open: OpenFiles) {
  /** The panel a tab is of, at its item; none once the panel is listed no more. */
  const atOf = ({ key, item }: OpenPanel): PanelAt | undefined => {
    const panel = panels.find((each) => each.key === key);
    return panel && { panel, item: { of: item } };
  };
  return {
    tab: (tab: OpenPanel, isShown: boolean): ReactNode => (
      <PanelTab at={atOf(tab)} isShown={isShown} key={tabId(tab)} open={open} tab={tab} />
    ),
    drawn: (tab: OpenPanel): ReactNode => <PanelInMain at={atOf(tab)} key={tabId(tab)} />,
  };
}
