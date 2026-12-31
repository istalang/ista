/**
 * The side panel's place: the one open beside the main area, resized by its edge, or drawn over
 * it where the page is a phone's width; and under the panel, the sections other panels asked to
 * stand in at its foot, each folded by its head.
 */

import { type ReactNode, useEffect, useRef } from 'react';
import { Fold } from '../../../kit/blocks/fold.tsx';
import { Count, PanelDrawn } from '../panel/panel-drawn.tsx';
import type { PanelShown } from '../panels-listed.ts';
import type { SidePanel } from '../panels-placed.ts';
import type { PlacesOpen } from '../places-open.ts';
import { Edge } from '../sized/edge.tsx';
import { Sized } from '../sized/sized.tsx';

const LEAVE = 'Close the side panel';

type SectionsOpen = 'isFolded' | 'fold' | 'asked' | 'sighted';

/**
 * A section at a side panel's foot. Asked for, it is brought into what is seen of the sections:
 * they scroll as one, so one opened below another's long rows would stay out of sight.
 */
function Section({
  section,
  open,
}: {
  readonly section: PanelShown;
  readonly open: Pick<PlacesOpen, SectionsOpen>;
}): ReactNode {
  const isOpen = !open.isFolded(section.key);
  const drawn = useRef<HTMLDivElement>(null);
  const { asked, sighted } = open;
  const isAsked = asked === section.key;
  useEffect(() => {
    if (isAsked) {
      drawn.current?.scrollIntoView({ block: 'nearest' });
      sighted();
    }
  }, [isAsked, sighted]);
  return (
    // The line over each section is drawn here: the fold inside is the first of its own box.
    <div className="border-line border-t" ref={drawn}>
      <Fold
        count={<Count at={{ panel: section }} />}
        isOpen={isOpen}
        onToggle={() => open.fold(section.key, isOpen)}
        strong={true}
        title={section.title}
      >
        <PanelDrawn at={{ panel: section }} className="flex-none" stands="section" />
      </Fold>
    </div>
  );
}

/** The panel and its sections, one under another. */
function Shown({
  side: { panel, sections },
  open,
}: {
  readonly side: SidePanel;
  readonly open: Pick<PlacesOpen, SectionsOpen>;
}): ReactNode {
  return (
    <>
      <PanelDrawn at={{ panel }} className="flex-1" stands="side" />
      {/* The sections share what the panel over them leaves, and scroll as one: however long each
          is, the panel keeps its part of the column and every section is reached to its end. */}
      <div className="flex max-h-[60%] min-h-0 flex-none flex-col overflow-y-auto *:flex-none">
        {sections.map((section) => (
          <Section key={section.key} open={open} section={section} />
        ))}
      </div>
    </>
  );
}

export function SidePlace({
  side,
  open,
}: {
  readonly side: SidePanel;
  readonly open: Pick<PlacesOpen, 'isDrawer' | 'leaveDrawer' | SectionsOpen>;
}): ReactNode {
  const shown = <Shown open={open} side={side} />;
  if (open.isDrawer) {
    // Over the main area and under the page's note (message/message.tsx), which nothing covers.
    return (
      <>
        <button
          aria-label={LEAVE}
          className="absolute inset-y-0 right-0 left-12 z-2 border-0 bg-[oklch(0.1_0.01_250/0.5)]"
          onClick={open.leaveDrawer}
          type="button"
        />
        <section
          aria-label={side.panel.title}
          className="absolute inset-y-0 left-12 z-3 flex w-[min(300px,calc(100%-48px))] flex-col border-line2 border-r bg-pane"
          onKeyDown={({ key }) => {
            if (key === 'Escape') {
              open.leaveDrawer();
            }
          }}
        >
          {shown}
        </section>
      </>
    );
  }
  return (
    <Sized
      className="relative flex flex-[0_1_auto] flex-col border-line border-r bg-pane"
      label={side.panel.title}
      part="side"
      unset="w-[272px]"
    >
      {shown}
      <Edge part="side" />
    </Sized>
  );
}
