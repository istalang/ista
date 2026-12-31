/**
 * The head and body of a panel of the frame's own that shows the run at the place looked at:
 * its head says the run's end at the present alone, and that its lines may have moved where the
 * build that ran is older than the code. One wrapper, so no panel words either for itself.
 */

import type { ReactNode } from 'react';
import { Panel } from '../../kit/blocks/layout.tsx';
import { mayHaveMoved } from '../../kit/words/sites.ts';
import { type BaseSession, endedThere } from '../../view/base-session.ts';

export function PlacePanel({
  session,
  children,
  ...panel
}: Pick<Parameters<typeof Panel>[0], 'title' | 'of' | 'children'> & {
  readonly session: BaseSession;
}): ReactNode {
  return (
    <Panel {...panel} ended={endedThere(session)} moved={mayHaveMoved(session.there)}>
      {children}
    </Panel>
  );
}
