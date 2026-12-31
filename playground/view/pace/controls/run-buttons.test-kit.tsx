/**
 * Pages that draw the run's buttons, for their tests: one that makes them once and draws them in
 * two places, as the frame does, and one that draws them alone.
 */

import type { View } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { usePlayground } from '../../../kit/session/use-playground.ts';
import { baseSessionOf } from '../../base-session.ts';
import { usePlaces } from '../places-asked.ts';
import { RunActionsGiven, useRunActions, useRunKeys } from './run-actions.ts';
import { RunButtons } from './run-buttons.tsx';

interface Over {
  readonly view: View;
}

const silent = { say: () => undefined };

export function Twice({ view }: Over): ReactNode {
  usePlayground(view);
  const session = baseSessionOf(view, undefined, silent);
  const actions = useRunActions(session, usePlaces(session, false));
  useRunKeys(actions);
  return (
    <RunActionsGiven value={actions}>
      <RunButtons session={session} size="bar" />
      <RunButtons session={session} size="head" />
    </RunActionsGiven>
  );
}

export function Alone({ view }: Over): ReactNode {
  usePlayground(view);
  return <RunButtons session={baseSessionOf(view, undefined, silent)} size="head" />;
}
