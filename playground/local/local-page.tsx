/**
 * The page `ista dev` serves (docs/work/playground/design.md §2.1): the frame over the server's
 * session, reading the project's files through it. The code is edited in the person's own
 * editor, so the page holds none.
 */

import type { Transport } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Frame } from '../frame/frame.tsx';
import type { LoadPanel } from '../kit/panel.ts';
import { usePlayground } from '../kit/use-playground.ts';

export function LocalPage({
  transport,
  loadPanel,
}: {
  readonly transport: Transport;
  readonly loadPanel: LoadPanel;
}): ReactNode {
  const view = usePlayground(transport);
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
