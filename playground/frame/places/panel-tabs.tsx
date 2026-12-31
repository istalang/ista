/**
 * A panel in the main area: its tab among the files' (../code/open-files.ts), under the icon its
 * place names and titled by the panel or by what its module says of the item it was opened at, and the panel itself where its tab is
 * in front of the code.
 */

import type { ReactNode } from 'react';
import { PanelIcon } from '../../kit/place/panel-icon.tsx';
import { type OpenFiles, type OpenPanel, tabId } from '../code/open-files.ts';
import { Tab } from '../code/tabs.tsx';
import { Count, PanelDrawn } from './panel/panel-drawn.tsx';
import { type PanelAt, useStanding } from './panel/panel-standing.tsx';

const GONE = 'This panel is not here any more.';
const tabIcon = 14;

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
  const { place } = at.panel;
  return (
    <Tab hint={at.panel.title} isShown={isShown} name={title} onClose={onClose} onShow={onShow}>
      {place.at === 'main' && place.icon !== undefined ? (
        <PanelIcon name={place.icon} size={tabIcon} />
      ) : null}
      {title}
      <Count at={at} />
    </Tab>
  );
}

/**
 * The tab of a panel of the main area. One whose panel is listed no more (`at` none) keeps its
 * tab, named by its key, so a person closes it: a tab is never there undrawn.
 */
export function PanelTab({
  at,
  tab,
  isShown,
  open,
}: {
  readonly at: PanelAt | undefined;
  readonly tab: OpenPanel;
  readonly isShown: boolean;
  readonly open: OpenFiles;
}): ReactNode {
  const onClose = () => open.closeTab(tabId(tab));
  const onShow = () => open.showPanel(tab.key, tab.item);
  return at === undefined ? (
    <Tab
      hint={GONE}
      isShown={isShown}
      name={tab.key}
      onClose={onClose}
      onShow={onShow}
      tone="text-mute"
    >
      {tab.key}
    </Tab>
  ) : (
    <PanelTabDrawn at={at} isShown={isShown} onClose={onClose} onShow={onShow} />
  );
}

/** The panel of a tab in front of the code, or that it is listed no more. */
export function PanelInMain({ at }: { readonly at: PanelAt | undefined }): ReactNode {
  return at === undefined ? (
    <p className="m-0 grid min-h-0 flex-1 place-content-center bg-pane text-mute">{GONE}</p>
  ) : (
    <PanelDrawn at={at} className="flex-1 bg-pane" stands="main" />
  );
}
