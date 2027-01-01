/**
 * The bar of icons at the page's left edge: one per side panel, in the order they are listed, the
 * open one marked, each with its panel's count on it. It stays at every width; what it opens is
 * beside it, or a drawer over the main area.
 */

import type { ReactNode } from 'react';
import { TippedButton } from '../../../kit/blocks/buttons/tipped-button.tsx';
import { PanelIcon } from '../../../kit/place/panel-icon.tsx';
import { Count } from '../panel/panel-drawn.tsx';
import type { SidePanel } from '../panels-placed.ts';
import { type PlacesOpen, panelKeysOf } from '../places-open.ts';

const LABEL = 'Side panels';
/** As an editor's activity bar has them: 24 px in a cell 48 px square. */
const iconSize = 24;

function IconButton({
  side: { panel, icon },
  isOpen,
  onPress,
}: {
  readonly side: SidePanel;
  readonly isOpen: boolean;
  readonly onPress: () => void;
}): ReactNode {
  const keys = panelKeysOf(panel.key);
  return (
    <TippedButton
      className={`relative grid h-12 w-full flex-none cursor-pointer place-items-center border-0 bg-transparent ${isOpen ? 'text-ice shadow-[inset_2px_0_0_var(--color-ice)]' : 'text-mute hover:text-ink'}`}
      isPressed={isOpen}
      onPress={onPress}
      placement="right"
      said={panel.title}
      {...(panel.kind === 'plugged' ? { from: panel.from } : {})}
      {...(keys === undefined ? {} : { keys })}
    >
      <PanelIcon name={icon} size={iconSize} />
      <Count at={{ panel }} on="icon" />
    </TippedButton>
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
      className="flex w-12 flex-none flex-col overflow-y-auto border-line border-r bg-pane [scrollbar-width:none]"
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
