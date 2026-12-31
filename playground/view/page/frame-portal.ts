/**
 * Where what a control opens over the page is drawn, a menu or a tooltip: inside the frame the
 * control stands in. At the document's end, the widget library's own default, it would stand
 * outside the frame's theme and widths.
 */

import { useCallback, useState } from 'react';
import type { PopoverProps } from 'react-aria-components';

/** The ref that finds the frame around `placed`, and the props that draw an overlay inside it. */
export function useFramePortal(): {
  readonly placed: (place: Element | null) => void;
  /**
   * The document's end outside any frame. None until `placed` looked for the frame, after the
   * first render: an overlay drawn open before that would open at the document's end, shut the
   * frame off from it (`inert`) and then be moved into that frame, dead to keys and presses.
   */
  readonly portal: Pick<PopoverProps, 'UNSTABLE_portalContainer'> | undefined;
} {
  const [frame, setFrame] = useState<Element | null | undefined>(undefined);
  // One callback for every render: a new one is detached and attached again each time.
  const placed = useCallback(
    (place: Element | null) => setFrame(place?.closest('[data-ista-frame]') ?? null),
    [],
  );
  if (frame === undefined) {
    return { placed, portal: undefined };
  }
  // biome-ignore lint/style/useNamingConvention: the library's own name of the prop.
  return { placed, portal: frame === null ? {} : { UNSTABLE_portalContainer: frame } };
}
