/**
 * The bottom panel: one bar, its tabs and then what the open one does (the panel's own buttons,
 * which it says inside itself, kit/place/in-bar.tsx), over the open panel. Its height, bar and
 * all, is dragged by its upper edge; shut (places-open.ts), its bar alone is left.
 *
 * Short of room, the bar goes on in a row below (kit/place/in-bar.tsx, the one rule). One row
 * scrolled sideways was tried, to keep a phone's page for the panel: it put the panel's own
 * buttons out of sight, with nothing saying they were there.
 */

import { type ReactNode, useState } from 'react';
import { Button } from 'react-aria-components';
import { BarGiven } from '../../kit/place/place-given.ts';
import { Count, PanelDrawn } from './panel/panel-drawn.tsx';
import type { PanelShown } from './panels-listed.ts';
import type { PlacesOpen } from './places-open.ts';
import { Edge } from './sized/edge.tsx';
import { Sized } from './sized/sized.tsx';

const LABEL = 'Bottom panels';

function Tab({
  panel,
  isShown,
  onPress,
}: {
  readonly panel: PanelShown;
  readonly isShown: boolean;
  readonly onPress: () => void;
}): ReactNode {
  return (
    <Button
      aria-pressed={isShown}
      className={`flex h-full cursor-pointer items-center gap-1.5 whitespace-nowrap border-0 bg-transparent p-0 font-medium text-[12px] uppercase tracking-[0.04em] hover:text-ink ${isShown ? 'text-ink shadow-[inset_0_-1px_0_var(--color-ink)]' : 'text-mute'}`}
      onPress={onPress}
    >
      {panel.title}
      <Count at={{ panel }} />
    </Button>
  );
}

export function BottomPlace({
  panels,
  open: { bottom, isBottomShut, chooseBottom },
}: {
  readonly panels: readonly PanelShown[];
  readonly open: Pick<PlacesOpen, 'bottom' | 'isBottomShut' | 'chooseBottom'>;
}): ReactNode {
  const [bar, setBar] = useState<Element | null>(null);
  if (bottom === undefined) {
    return null;
  }
  return (
    <Sized
      // On a phone its edge is hidden, so a height dragged on a wide page is not kept there.
      className="relative flex min-w-0 flex-col border-line2 border-t bg-bg small:h-auto! small:max-h-[60%]"
      isShut={isBottomShut}
      label={bottom.title}
      part="bottom"
      unset="h-[226px]"
    >
      {isBottomShut ? null : <Edge part="bottom" />}
      <div className="flex min-h-[42px] min-w-0 flex-none flex-wrap items-center gap-x-1 border-line border-b bg-pane px-2.5 small:px-2">
        <nav aria-label={LABEL} className="flex h-[41px] flex-none items-stretch gap-5 pr-1.5 pl-1">
          {panels.map((panel) => (
            <Tab
              isShown={panel === bottom && !isBottomShut}
              key={panel.key}
              onPress={() => chooseBottom(panel.key)}
              panel={panel}
            />
          ))}
        </nav>
        <div className="contents" ref={setBar} />
      </div>
      <BarGiven value={bar}>
        <PanelDrawn
          at={{ panel: bottom }}
          // Shut, it is drawn still and out of sight: the bar's buttons are the open panel's own.
          className={isBottomShut ? 'hidden' : 'flex-1 small:h-[132px] small:flex-none'}
          key={bottom.key}
          stands="bottom"
        />
      </BarGiven>
    </Sized>
  );
}
