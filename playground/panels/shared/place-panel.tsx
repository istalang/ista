/**
 * The head and body of a panel of the frame's own that shows the run at the place looked at:
 * its head says the run's end at the present alone, and that its lines may have moved where the
 * build that ran is older than the code. One wrapper, so no panel words either for itself.
 */

import type { ReactNode } from 'react';
import { Panel, PanelHead } from '../../kit/blocks/layout.tsx';
import { mayHaveMoved } from '../../kit/words/sites.ts';
import { type BaseSession, endedThere } from '../../view/base-session.ts';

/** The head alone, for a panel that lays out its own body (a list from edge to edge). */
export function PlaceHead({
  session,
  title,
}: {
  readonly session: BaseSession;
  readonly title: string;
}): ReactNode {
  return (
    <PanelHead ended={endedThere(session)} moved={mayHaveMoved(session.there)} title={title} />
  );
}

export function PlacePanel({
  session,
  title,
  children,
}: {
  readonly session: BaseSession;
  readonly title: string;
  readonly children: ReactNode;
}): ReactNode {
  return (
    <Panel ended={endedThere(session)} moved={mayHaveMoved(session.there)} title={title}>
      {children}
    </Panel>
  );
}
