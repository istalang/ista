/**
 * The margin of a file shown read only, for its source (kit/source/source-view.tsx): the
 * breakpoints on its lines, and a press on one. The text shown may be newer than the build a
 * breakpoint's line is of, so both are read by the build's text (view/pace/breakpoints.ts).
 *
 * The press is the same function from draw to draw, as the source asks: another each time would
 * draw every line of the file again.
 */

import { resultOf } from '@istalang/ista/playground';
import { useCallback, useMemo, useRef } from 'react';
import { useAsked } from '../../../kit/session/use-asked.ts';
import { type BaseSession, tell } from '../../../view/base-session.ts';
import { dotsIn, dotsOver, pressedAt } from '../../../view/pace/breakpoints.ts';

/** The margin of the file `module`, whose text is shown as `shown`. */
export function useMargin(
  session: BaseSession,
  module: string | undefined,
  shown: string | undefined,
) {
  const { command, now } = session;
  // Answered with nothing where no build has the file, which is not the same as not yet.
  const built = useAsked(
    module === undefined
      ? undefined
      : {
          key: `${session.build?.latest}:${module}`,
          ask: async () => ({ text: resultOf(await command({ kind: 'built', module }))?.text }),
        },
  );
  const { breakpoints } = now;
  const dots = useMemo(
    () =>
      built === undefined
        ? undefined
        : dotsOver(dotsIn({ breakpoints }, module), built.text, shown ?? ''),
    [breakpoints, module, built, shown],
  );
  const latest = useRef({ session, module, shown, built });
  latest.current = { session, module, shown, built };
  const onMargin = useCallback((line: number) => {
    const { module: its, shown: text = '', built: of, session: asked } = latest.current;
    // Until the build's text is read, whose line was pressed is not known.
    if (its !== undefined && of !== undefined) {
      tell(asked, pressedAt(its, line, { shown: text, built: of.text }));
    }
  }, []);
  return { dots, onMargin };
}
