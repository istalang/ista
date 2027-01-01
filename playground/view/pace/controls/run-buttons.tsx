/**
 * The run's buttons a page draws wherever the run is driven from, the timeline's bar and the
 * Debugger's head (playground/README.md, Page rules): the steps back, play, then the steps on, at the size of
 * where they stand. What they do is the frame's one value (run-actions.ts), so every mount presses the
 * same thing.
 */

import type { ReactNode } from 'react';
import { Control, type ControlSize } from './control.tsx';
import { useRunActionsGiven } from './run-actions.ts';

/**
 * The steps that go on, after play; those back stand before it, back into first (the human's
 * rulings).
 */
const forward = ['over', 'into', 'out'] as const;

/** The steps back, play and the steps on, in a row of whoever mounts them. */
export function RunButtons({ size }: { readonly size: ControlSize }): ReactNode {
  const { play, steps } = useRunActionsGiven();
  return (
    <>
      <Control {...steps.backInto} size={size} />
      <Control {...steps.back} size={size} />
      <Control {...play} look="main" size={size} />
      {forward.map((way) => (
        <Control {...steps[way]} key={way} size={size} />
      ))}
    </>
  );
}
