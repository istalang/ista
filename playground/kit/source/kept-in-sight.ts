/**
 * A line gone to stays in sight as the box it is in takes another size, unless it was scrolled away
 * from: one rule for the page's editor and the files read only, each giving its own measures.
 */

/** What is measured of the box, in pixels, `top` and `bottom` the line's from the box's own top. */
interface Measured {
  readonly height: () => number;
  /** Where the line is; none with no line to keep. */
  readonly line: () => { readonly top: number; readonly bottom: number } | undefined;
  readonly reveal: () => void;
}

/** What to do each time the box took another size. */
export function keptInSight({ height, line, reveal }: Measured): () => void {
  let before = height();
  return () => {
    const now = height();
    // Hidden, it has no size: what was in sight is, once it is shown again.
    if (now === 0) {
      return;
    }
    const at = line();
    const wasSeen = at !== undefined && at.top >= 0 && at.top < before;
    before = now;
    if (wasSeen && at.bottom > now) {
      reveal();
    }
  };
}
