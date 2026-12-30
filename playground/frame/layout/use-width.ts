/** How wide a part of the page is drawn, for what a width decides that no style can: what is open. */

import { type RefObject, useLayoutEffect, useState } from 'react';

/** The width of `box`, in pixels; undefined where nothing measures it. */
export function useWidth(box: RefObject<Element | null>): number | undefined {
  const [width, setWidth] = useState<number | undefined>(undefined);
  // Before the page is painted: what a width decides is never drawn twice.
  useLayoutEffect(() => {
    const measured = box.current;
    if (measured === null) {
      return;
    }
    const measure = () => setWidth(measured.clientWidth === 0 ? undefined : measured.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(measured);
    return () => observer.disconnect();
  }, [box]);
  return width;
}
