/**
 * The run's buttons a page draws wherever the run is driven from (docs/work/playground/
 * design-next.md, The run buttons, twice): play, then a debugger's steps, at the size of where
 * they stand. What they do is the frame's one value (run-actions.ts); a panel drawn alone, with
 * no frame around it, makes its own.
 */

import { type ReactNode, useContext } from 'react';
import type { BaseSession } from '../../base-session.ts';
import { Control, type ControlSize } from './control.tsx';
import { type RunActions, RunActionsGiven, stepWays, useRunActions } from './run-actions.ts';

const none = new Map<number, never>();

function Drawn({
  actions: { play, steps },
  size,
}: {
  readonly actions: RunActions;
  readonly size: ControlSize;
}): ReactNode {
  return (
    <>
      <Control {...play} look="main" size={size} />
      {stepWays.map((way) => (
        <Control {...steps[way]} key={way} size={size} />
      ))}
    </>
  );
}

/** The buttons over a session of their own: no frame gave any. */
function Alone({
  session,
  size,
}: {
  readonly session: BaseSession;
  readonly size: ControlSize;
}): ReactNode {
  return <Drawn actions={useRunActions(session, none)} size={size} />;
}

/** Play and the steps of `session`'s run, in a row of whoever mounts them. */
export function RunButtons({
  session,
  size,
}: {
  readonly session: BaseSession;
  readonly size: ControlSize;
}): ReactNode {
  const given = useContext(RunActionsGiven);
  return given === undefined ? (
    <Alone session={session} size={size} />
  ) : (
    <Drawn actions={given} size={size} />
  );
}
