/**
 * The panels' tabs of the main area, after the files' (main/main-tabs.ts), and the panel in front
 * of the code: each a panel at the item it was opened at, titled by the panel, or by what its
 * module says of the item.
 */

import type { ReactNode } from 'react';
import { Tab } from '../../code/tabs.tsx';
import { Count, PanelDrawn } from '../panel/panel-drawn.tsx';
import { type PanelAt, useStanding } from '../panel/panel-standing.tsx';
import type { PanelShown } from '../panels-listed.ts';
import type { PlacesOpen } from '../places-open.ts';
import { type PanelTab, tabId } from './main-tabs.ts';

/** The panel a tab is of, at its item; none once the panel is listed no more. */
const atOf = (panels: readonly PanelShown[], { key, item }: PanelTab): PanelAt | undefined => {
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

export function PanelTabs({
  panels,
  open: { tabs, front, show, closeTab },
}: {
  /** The panels of the main area. */
  readonly panels: readonly PanelShown[];
  readonly open: Pick<PlacesOpen, 'tabs' | 'front' | 'show' | 'closeTab'>;
}): ReactNode {
  return tabs.map((tab) => {
    const at = atOf(panels, tab);
    return at === undefined ? null : (
      <PanelTabDrawn
        at={at}
        isShown={front === tab}
        key={tabId(tab)}
        onClose={() => closeTab(tabId(tab))}
        onShow={() => show(tab.key, tab.item)}
      />
    );
  });
}

/** The panel in front of the code; nothing where a file is. */
export function PanelInFront({
  panels,
  front,
}: {
  readonly panels: readonly PanelShown[];
  readonly front: PanelTab | undefined;
}): ReactNode {
  const at = front && atOf(panels, front);
  return at === undefined || front === undefined ? null : (
    <PanelDrawn at={at} className="flex-1 bg-pane" key={tabId(front)} stands="main" />
  );
}
