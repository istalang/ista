/**
 * The page `ista dev` serves (docs/work/playground/design.md §2.1): the frame over the server's
 * session, reading the project's files through it. The code is edited in the person's own
 * editor, so the page holds none.
 */

import type { View } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Frame } from '../frame/frame.tsx';
import type { LoadPanel } from '../kit/panel.ts';

export function LocalPage({
  view,
  loadPanel,
}: {
  /** The view of the server's session, made and closed by the page's entry. */
  readonly view: View;
  readonly loadPanel: LoadPanel;
}): ReactNode {
  return (
    <Frame
      loadPanel={loadPanel}
      source={{
        read: async (file) => {
          const answer = await view.send({ kind: 'source', file });
          if (answer.kind !== 'done') {
            throw new Error(
              answer.kind === 'refused' ? answer.why : 'The playground was restarted.',
            );
          }
          return answer.result;
        },
      }}
      view={view}
    />
  );
}
