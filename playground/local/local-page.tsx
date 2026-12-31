/**
 * The page `ista dev` serves (docs/arch/playground.md, Builds): the frame over the server's
 * session, reading the project's files through it. The code is edited in the person's own
 * editor, so the page holds none.
 */

import { refusalOf, resultOf, type View } from '@istalang/ista/playground';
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
          const source = resultOf(answer);
          if (source === undefined) {
            throw new Error(refusalOf(answer) ?? 'The playground was restarted.');
          }
          return source;
        },
      }}
      view={view}
    />
  );
}
