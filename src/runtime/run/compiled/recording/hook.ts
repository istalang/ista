/**
 * What a recording build's code calls of its recorder (recorder.ts), as the program's code calls
 * it: the host's stack may run out beneath any such call, in telling or in whoever listens, and
 * is then said from that call, where a trace finds the program's frames.
 */

import { exhaustedHere } from '../../../natives/panic.ts';

/** `tell`, as code of the program calls it (the banner). */
export function hook<Given extends unknown[], Answer>(tell: (...given: Given) => Answer) {
  return (...given: Given): Answer => {
    try {
      return tell(...given);
    } catch (error) {
      throw exhaustedHere(error);
    }
  };
}
