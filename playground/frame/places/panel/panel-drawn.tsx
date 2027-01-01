/**
 * A panel as the page draws one, at whichever place (docs/arch/playground-plugins.md): its
 * body kept its own, and the count that stands where the panel does.
 *
 * - **Counted with its panel unmounted:** the count is the panel's `report` over the view as it
 *   stands, asked of every panel listed, shown or not.
 * - **One body for every place and every bringer:** a boundary, so a panel's failure is its own,
 *   and for a plug-in's a page state of its own, whose keys are its author's. A tab of the main
 *   area is a panel at one of its items, so its state is that item's.
 * - Once the run is over a panel shows what it last held and is still read: scrolled, its views
 *   chosen. What it sends then is the session's to refuse, so the page takes nothing away from
 *   it. Rejected: making it inert, which also stops reading it.
 */

import type { ReactNode } from 'react';
import { Blocks, Empty } from '../../../kit/blocks/layout.tsx';
import { PageStateScope } from '../../../kit/page-state.ts';
import { PanelStands } from '../../../kit/place/place-given.ts';
import { panelAtId } from '../panels-listed.ts';
import { PanelBoundary, PanelFailure, PanelStopped } from './panel-boundary.tsx';
import { type PanelAt, usePanelRead } from './panel-read.tsx';

const DOT = '•';

/** How a count is drawn where it stands: in a line of words, or on a corner of an icon. */
const counts = {
  line: {
    box: 'font-mono text-[11.5px]',
    hot: 'rounded-[5px] bg-amber px-1.5 py-px font-medium text-on',
    cool: 'text-mute',
    failed: 'Error',
  },
  icon: {
    box: 'absolute right-1.5 bottom-1.5 grid h-[17px] min-w-[17px] place-items-center rounded-[5px] px-1 font-medium font-mono text-[10.5px]',
    hot: 'bg-amber text-on',
    cool: 'bg-raise text-text',
    failed: '!',
  },
} as const;

/** A panel's count: its items, a dot where all of them are outside the selection, or its failure. */
export function Count({
  at,
  on = 'line',
}: {
  readonly at: PanelAt;
  readonly on?: keyof typeof counts;
}): ReactNode {
  const { failure, thrown, report } = usePanelRead(at);
  const { box, hot, cool, failed } = counts[on];
  if (failure !== undefined || thrown !== undefined) {
    return <span className={`${box} text-err`}>{failed}</span>;
  }
  if (report === undefined || report.count + report.elsewhere === 0) {
    return null;
  }
  return report.count === 0 ? (
    <span className={`${box} ${cool}`} title={`${report.elsewhere} in other contexts`}>
      {DOT}
    </span>
  ) : (
    <span className={`${box} ${report.attention ? hot : cool}`}>{report.count}</span>
  );
}

/** A panel as it stands: drawn, still coming, or failed to come; its own failure kept its own. */
function Body({ at }: { readonly at: PanelAt }): ReactNode {
  const { drawn, attempt, failure, thrown, reload } = usePanelRead(at);
  if (thrown !== undefined) {
    return <PanelStopped message={thrown} onReload={reload} />;
  }
  if (drawn !== undefined) {
    return (
      <PanelBoundary key={attempt} onReload={reload}>
        {drawn}
      </PanelBoundary>
    );
  }
  return failure === undefined ? (
    <Blocks>
      <Empty
        title="Loading the panel"
        why="It comes from its package, and is drawn when it has arrived."
      />
    </Blocks>
  ) : (
    <PanelFailure message={failure} onReload={reload} title="This panel could not be loaded" />
  );
}

/**
 * The page state a panel's body is drawn in: the page's own for the page's panels, which share
 * their keys on purpose; a part of its own for a plug-in's, and for a panel at an item.
 */
function Scoped({ at, children }: { readonly at: PanelAt; readonly children: ReactNode }) {
  const { panel, item } = at;
  if (panel.kind === 'own' && item === undefined) {
    return children;
  }
  const name = item === undefined ? `panel:${panel.key}` : panelAtId(panel.key, item.of);
  return <PageStateScope name={name}>{children}</PageStateScope>;
}

/** The panel in the box of its place, which says by `stands` where that is. */
export function PanelDrawn({
  at,
  stands,
  className = '',
}: {
  readonly at: PanelAt;
  readonly stands: 'side' | 'section' | 'bottom' | 'main';
  readonly className?: string;
}): ReactNode {
  return (
    <article
      aria-label={at.panel.title}
      className={`flex min-h-0 min-w-0 flex-col overflow-auto ${className}`}
    >
      <PanelStands value={stands}>
        <Scoped at={at}>
          <Body at={at} />
        </Scoped>
      </PanelStands>
    </article>
  );
}
