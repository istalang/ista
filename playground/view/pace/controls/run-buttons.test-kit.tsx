/**
 * A page that draws the run's buttons, for their tests: it makes them once and draws them in two
 * places, as the frame does.
 */

import { ownCodeShown, type View } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { usePlayground } from '../../../kit/session/use-playground.ts';
import { baseSessionOf } from '../../base-session.ts';
import { usePlaces } from '../places-asked.ts';
import { RunActionsGiven, useRunActions, useRunKeys } from './run-actions.ts';
import { RunButtons } from './run-buttons.tsx';

/** What a frame gives, for buttons that read none of it. */
const silent = { say: () => undefined, logsCleared: undefined, clearLogs: () => undefined };

interface Over {
  readonly view: View;
}

export function Twice({ view }: Over): ReactNode {
  usePlayground(view);
  const session = baseSessionOf(view, undefined, silent);
  const actions = useRunActions(session, usePlaces(session, ownCodeShown), ownCodeShown);
  useRunKeys(actions);
  return (
    <RunActionsGiven value={actions}>
      <RunButtons size="bar" />
      <RunButtons size="head" />
    </RunActionsGiven>
  );
}
