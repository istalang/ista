/**
 * The bar of icons at the page's left edge: one per side panel, in the order they are listed, the
 * open one marked, each with its panel's count on it. It stays at every width; what it opens is
 * beside it, or a drawer over the main area.
 */

import type { ReactNode } from 'react';
import { Button, Tooltip, TooltipTrigger } from 'react-aria-components';
import { useFramePortal } from '../../../view/page/frame-portal.ts';
import { keyWords } from '../../../view/page/page-key.ts';
import { Count } from '../panel/panel-drawn.tsx';
import type { SidePanel } from '../panels-placed.ts';
import { type PlacesOpen, panelKeys } from '../places-open.ts';
import { PanelIcon } from './panel-icon.tsx';

const LABEL = 'Side panels';
const iconSize = 20;

function IconButton({
  side: { panel, icon },
  isOpen,
  onPress,
}: {
  readonly side: SidePanel;
  readonly isOpen: boolean;
  readonly onPress: () => void;
}): ReactNode {
  const { placed, portal } = useFramePortal();
  const keys = panelKeys[panel.key];
  return (
    <TooltipTrigger delay={500}>
      <Button
        aria-description={panel.kind === 'plugged' ? `From ${panel.from}` : undefined}
        aria-label={panel.title}
        aria-pressed={isOpen}
        className={`relative grid h-[46px] w-full flex-none cursor-pointer place-items-center border-0 bg-transparent hover:text-ink ${isOpen ? 'text-ink shadow-[inset_2px_0_0_var(--color-ice)]' : 'text-mute'}`}
        onPress={onPress}
        ref={placed}
        {...(keys === undefined ? {} : { 'aria-keyshortcuts': keys })}
      >
        <PanelIcon name={icon} size={iconSize} />
        <Count at={{ panel }} on="icon" />
      </Button>
      <Tooltip
        className="rounded-md border border-line2 bg-raise px-2.5 py-1.5 text-[12.5px] text-text"
        offset={6}
        placement="right"
        {...portal}
      >
        {panel.title}
        {panel.kind === 'plugged' ? <span className="ml-2 text-mute">{panel.from}</span> : null}
        {keys === undefined ? null : (
          <span className="ml-2 font-mono text-mute">{keyWords(keys)}</span>
        )}
      </Tooltip>
    </TooltipTrigger>
  );
}

export function IconBar({
  sides,
  open,
}: {
  readonly sides: readonly SidePanel[];
  readonly open: Pick<PlacesOpen, 'side' | 'toggleSide'>;
}): ReactNode {
  return (
    <nav
      aria-label={LABEL}
      className="z-7 flex w-12 flex-none flex-col overflow-y-auto border-line border-r bg-pane [scrollbar-width:none]"
    >
      {sides.map((side) => (
        <IconButton
          isOpen={open.side === side}
          key={side.panel.key}
          onPress={() => open.toggleSide(side.panel.key)}
          side={side}
        />
      ))}
    </nav>
  );
}
