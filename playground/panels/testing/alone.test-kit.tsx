/**
 * One of the frame's own panels alone over a view, a scripted session's or a real one's: with the
 * page state and the run's buttons a frame gives it, and what it says to the person handed on.
 */

import { ownCodeShown, type View } from '@istalang/ista/playground';
import { type ReactNode, useState } from 'react';
import { useFrameGiven } from '../../frame/places/panel/frame-given.ts';
import { emptyPageState, PageStateContext } from '../../kit/page-state.ts';
import { usePlayground } from '../../kit/session/use-playground.ts';
import { baseSessionOf, type FrameGiven } from '../../view/base-session.ts';
import { RunActionsGiven, useRunActions } from '../../view/pace/controls/run-actions.ts';
import { usePlaces } from '../../view/pace/places-asked.ts';
import type { BasePanel } from '../built-in.ts';

/** The panel over the view, with the page state a frame gives it. */
export function Alone({
  panel,
  id,
  view,
  say,
  onGiven,
}: {
  readonly panel: BasePanel;
  /** The id the frame lists it under: what it is opened at. */
  readonly id: string | undefined;
  readonly view: View;
  readonly say: (note: string) => void;
  /** Told what the frame's part of the session is, at each drawing: what a `report` is asked over. */
  readonly onGiven?: (given: FrameGiven) => void;
}): ReactNode {
  usePlayground(view);
  const [state] = useState(emptyPageState);
  const given = useFrameGiven(say);
  onGiven?.(given);
  const session = baseSessionOf(view, id, given);
  const actions = useRunActions(session, usePlaces(session, ownCodeShown), ownCodeShown);
  const Panel = panel.default;
  return (
    <PageStateContext value={state}>
      <RunActionsGiven value={actions}>
        <Panel session={session} />
      </RunActionsGiven>
    </PageStateContext>
  );
}
