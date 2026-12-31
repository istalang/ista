/**
 * A panel in the main area: its tab among the files' (../code/open-files.ts), titled by the panel
 * or by what its module says of the item it was opened at, and the panel itself where its tab is
 * in front of the code.
 */

import type { ReactNode } from 'react';
import { type OpenFiles, type OpenPanel, tabId } from '../code/open-files.ts';
import { Tab } from '../code/tabs.tsx';
import { Count, PanelDrawn } from './panel/panel-drawn.tsx';
import { type PanelAt, useStanding } from './panel/panel-standing.tsx';
import type { PanelShown } from './panels-listed.ts';

/** The panel a tab is of, at its item; none once the panel is listed no more. */
const atOf = (panels: readonly PanelShown[], { key, item }: OpenPanel): PanelAt | undefined => {
  const panel = panels.find((each) => each.key === key);
  return panel && { panel, item: { of: item } };
};

function PanelTabDrawn({
  at,
  isShown,
  onShow,
  onClose,
}: {
  readonly at: PanelAt;
  readonly isShown: boolean;
  readonly onShow: () => void;
  readonly onClose: () => void;
}): ReactNode {
  const { title } = useStanding(at);
  return (
    <Tab hint={at.panel.title} isShown={isShown} name={title} onClose={onClose} onShow={onShow}>
      {title}
      <Count at={at} />
    </Tab>
  );
}

/** The tab of a panel of the main area; nothing once the panel is listed no more. */
export function PanelTab({
  panels,
  tab,
  isShown,
  open,
}: {
  readonly panels: readonly PanelShown[];
  readonly tab: OpenPanel;
  readonly isShown: boolean;
  readonly open: OpenFiles;
}): ReactNode {
  const at = atOf(panels, tab);
  return at === undefined ? null : (
    <PanelTabDrawn
      at={at}
      isShown={isShown}
      onClose={() => open.closeTab(tabId(tab))}
      onShow={() => open.showPanel(tab.key, tab.item)}
    />
  );
}

/** The panel of a tab in front of the code. */
export function PanelInMain({ at }: { readonly at: PanelAt }): ReactNode {
  return <PanelDrawn at={at} className="flex-1 bg-pane" stands="main" />;
}
