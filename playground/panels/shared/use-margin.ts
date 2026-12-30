/**
 * The margin of a file shown read only, for its source (kit/source/source-view.tsx): the
 * breakpoints on its lines, and a press on one. The press is the same function from draw to
 * draw, as the source asks: another each time would draw every line of the file again.
 */

import { useCallback, useRef } from 'react';
import { type BaseSession, tell } from '../../view/base-session.ts';
import { dotsIn, toggled } from '../../view/pace/breakpoints.ts';

export function useMargin(session: BaseSession, module: string | undefined) {
  const latest = useRef({ session, module });
  latest.current = { session, module };
  const onMargin = useCallback((line: number) => {
    const { session: shown, module: its } = latest.current;
    if (its !== undefined) {
      tell(shown, toggled(shown.now, { module: its, line }));
    }
  }, []);
  return { dots: dotsIn(session.now, module), onMargin };
}
