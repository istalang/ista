/**
 * The run's buttons a page draws wherever the run is driven from (docs/work/playground/
 * design-next.md, The run buttons, twice): play, then a debugger's steps, at the size of where
 * they stand. What they do is the frame's one value (run-actions.ts), so every mount presses the
 * same thing.
 */

import type { ReactNode } from 'react';
import { Control, type ControlSize } from './control.tsx';
import { stepWays, useRunActionsGiven } from './run-actions.ts';

/** Play and the steps of the run, in a row of whoever mounts them. */
export function RunButtons({ size }: { readonly size: ControlSize }): ReactNode {
  const { play, steps } = useRunActionsGiven();
  return (
    <>
      <Control {...play} look="main" size={size} />
      {stepWays.map((way) => (
        <Control {...steps[way]} key={way} size={size} />
      ))}
    </>
  );
}
