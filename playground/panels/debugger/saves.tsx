/**
 * The debugger's list of where what is selected stopped (the canvas, DebugReplay, DebugMain): a
 * context's saves, each said by what it had done as it saved, and a start's awaits, which save
 * nothing. A row looks at its moment: the page stands there, as it was then.
 */

import { type RanBy, streamOf } from '@istalang/ista/playground';
import type { ReactNode } from 'react';
import { Row } from '../../kit/blocks/row.tsx';
import { dayAndTime, yearOf } from '../../kit/words/times.ts';
import { awaitedWords } from '../../view/awaited/awaited-words.ts';
import type { BaseSession } from '../../view/base-session.ts';
import { stretchWords } from '../../view/history/moment-words.ts';
import { usePositionControl } from '../../view/history/position.ts';
import { type Moment, type Stretch, stretchesOf, stretchOf } from '../../view/history/stretches.ts';

const NONE = 'None yet';

/** The line a moment stood on, as a row says it after its words; none where it has no line. */
const onLine = ({ site }: Moment): string => (site === undefined ? '' : `, line ${site.line}`);

/** The moment a row of `stretch` looks at: a context's save, a start's stop. */
const shownOf = (stretch: Stretch, isStart: boolean): Moment | undefined =>
  isStart ? stretch.stop : stretch.saved;

export function Stops({
  session,
  ran,
}: {
  readonly session: BaseSession;
  readonly ran: RanBy;
}): ReactNode {
  const { viewed } = session;
  const { position, show } = usePositionControl(session);
  const isStart = 'start' in ran;
  const run = viewed.run?.run;
  const year = yearOf(viewed.clock ?? 0);
  const awaited = awaitedWords(viewed);
  const stretches = stretchesOf(viewed.moments);
  const stretchLooked = position && stretchOf(stretches, position.moment);
  const rows = stretches
    .filter((stretch) => stretch.stream === streamOf(ran))
    .flatMap((stretch) => {
      const shown = shownOf(stretch, isStart);
      return shown === undefined ? [] : [{ stretch, shown }];
    });
  if (rows.length === 0) {
    return <Row title={NONE} tone="mute" />;
  }
  return rows
    .map((row, at) => ({ ...row, number: at + 1 }))
    .toReversed()
    .map(({ stretch, shown, number }) => {
      // The stretch the position stands in: the arrow of where a replay stands, on a lit row.
      const isLooked = stretch === stretchLooked;
      return (
        <Row
          end={dayAndTime(shown.at, year)}
          isCurrent={isLooked}
          isOn={isLooked}
          key={shown.moment}
          mono={true}
          onPress={run === undefined ? undefined : () => show({ run, moment: shown.moment })}
          title={String(number)}
          value={`${stretchWords(stretch, awaited)}${onLine(stretch.stop ?? shown)}`}
        />
      );
    });
}
