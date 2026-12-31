/**
 * One of the frame's own panels alone over a view, a scripted session's or a real one's: with the
 * page state and the run's buttons a frame gives it, and what it says to the person handed on.
 */

import type { View } from '@istalang/ista/playground';
import { type ReactNode, useState } from 'react';
import { emptyPageState, PageStateContext } from '../../kit/page-state.ts';
import { usePlayground } from '../../kit/session/use-playground.ts';
import { baseSessionOf } from '../../view/base-session.ts';
import { RunActionsGiven, useRunActions } from '../../view/pace/controls/run-actions.ts';
import { usePlaces } from '../../view/pace/places-asked.ts';
import type { BasePanel } from '../built-in.ts';

/** The panel over the view, with the page state a frame gives it. */
export function Alone({
  panel,
  id,
  view,
  say,
}: {
  readonly panel: BasePanel;
  /** The id the frame lists it under: what it is opened at. */
  readonly id: string | undefined;
  readonly view: View;
  readonly say: (note: string) => void;
}): ReactNode {
  usePlayground(view);
  const [state] = useState(emptyPageState);
  const session = baseSessionOf(view, id, { say });
  const actions = useRunActions(session, usePlaces(session, false));
  const Panel = panel.default;
  return (
    <PageStateContext value={state}>
      <RunActionsGiven value={actions}>
        <Panel session={session} />
      </RunActionsGiven>
    </PageStateContext>
  );
}
