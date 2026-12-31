/**
 * The head and body of a panel of the frame's own that shows the run at the place looked at:
 * its head says the run's end at the present alone, and that its lines may have moved where the
 * build that ran is older than the code. One wrapper, so no panel words either for itself.
 */

import type { ReactNode } from 'react';
import { Panel, PanelHead } from '../../kit/blocks/layout.tsx';
import { mayHaveMoved } from '../../kit/words/sites.ts';
import { type BaseSession, endedThere } from '../../view/base-session.ts';

export function PlacePanel({
  session,
  title,
  lays = 'blocks',
  children,
}: {
  readonly session: BaseSession;
  readonly title: string;
  /** Who lays out its body: the kit, as blocks in a box that scrolls, or the panel itself (a list from edge to edge). */
  readonly lays?: 'blocks' | 'itself';
  readonly children: ReactNode;
}): ReactNode {
  const head = { ended: endedThere(session), moved: mayHaveMoved(session.there), title };
  return lays === 'blocks' ? (
    <Panel {...head}>{children}</Panel>
  ) : (
    <>
      <PanelHead {...head} />
      {children}
    </>
  );
}
