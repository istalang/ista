/** How a session's pace is watched by a person (index.ts): how long it stays for them, and for a module. */

import type { Watching } from '../runner-link.ts';

/** What of its session's seams the pace reads. */
export interface PaceWatching extends Pick<Watching, 'every'> {
  /**
   * How long playing stays before the clock jumps to a timer ahead, in milliseconds: about a
   * second unless said, and 0, which jumps at once, where nobody watches.
   */
  readonly lingers?: number;
  /**
   * How long the clock, moved by hand, stays for a module to answer a call, in milliseconds: a
   * second unless said, and 0, which stays for none.
   */
  readonly answersWithin?: number;
}

/** How long playing stays before a jump of the clock, where its session says nothing else. */
export const lingersUnlessSaid = 900;

/** How long a moved clock stays for a module's answer, where its session says nothing else. */
export const answersWithinUnlessSaid = 1000;
