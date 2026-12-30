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
  title,
  about,
  children,
}: {
  readonly session: BaseSession;
  readonly title: string;
  readonly about: string;
  readonly children: ReactNode;
}): ReactNode {
  return (
    <Panel
      about={about}
      ended={endedThere(session)}
      moved={mayHaveMoved(session.there)}
      title={title}
    >
      {children}
    </Panel>
  );
}
